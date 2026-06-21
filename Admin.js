/* ============================================================
   PARCEL DELIVERY TRACKING SYSTEM — GROUP 5  */
   
/* ════════════════════════════════════════════════════════
   SECTION 1: DATA LAYER
   ════════════════════════════════════════════════════════ */

const STORAGE_KEY = "parcel_track_db_v1";

function loadDB() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) return JSON.parse(raw);
  return { users: [], parcels: [], history: [], nextUserId: 1, nextParcelId: 1, nextHistoryId: 1 };
}

function saveDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function seedDemoData() {
  const db = loadDB();
  if (db.users.length > 0) return;

  const demoUsers = [
    { firstName: "Alice", lastName: "Mwangi", email: "alice@mail.com", role: "customer", address: "Karen, Nairobi" },
    { firstName: "Bob", lastName: "Ochieng", email: "bob@mail.com", role: "customer", address: "Westlands, Nairobi" },
    { firstName: "Carol", lastName: "Adhiambo", email: "carol@mail.com", role: "customer", address: "South B, Nairobi" },
    { firstName: "Dennis", lastName: "Njoroge", email: "dennis@mail.com", role: "customer", address: "Kilimani, Nairobi" },
    { firstName: "Admin", lastName: "User", email: "admin@mail.com", role: "admin", address: "HQ, Nairobi" },
  ];
  demoUsers.forEach(u => db.users.push({ id: db.nextUserId++, ...u, createdAt: daysAgoISO(20) }));

  const demoParcels = [
    { item: 'MacBook Pro 14"', senderId: 1, recipientId: 2, status: "In Transit", priority: "Express", daysAgo: 1 },
    { item: "Nike Air Max Sneakers", senderId: 2, recipientId: 4, status: "Out for Delivery", priority: "Standard", daysAgo: 2 },
    { item: "Organic Honey 5kg", senderId: 3, recipientId: 1, status: "Delivered", priority: "Standard", daysAgo: 4 },
    { item: "Samsung Galaxy S24", senderId: 1, recipientId: 3, status: "Pending", priority: "Same Day", daysAgo: 0 },
    { item: "Birthday Cake Box", senderId: 4, recipientId: 2, status: "Cancelled", priority: "Express", daysAgo: 5 },
  ];
  demoParcels.forEach(p => {
    const id = db.nextParcelId++;
    const trackingNumber = generateTrackingNumber();
    db.parcels.push({
      id, trackingNumber, itemName: p.item,
      senderId: p.senderId, recipientId: p.recipientId,
      status: p.status, priority: p.priority, createdAt: daysAgoISO(p.daysAgo),
    });
    db.history.push({
      id: db.nextHistoryId++, parcelId: id, status: p.status,
      location: "Warehouse", updatedBy: "System", updatedAt: daysAgoISO(p.daysAgo),
    });
  });

  saveDB(db);
}

function daysAgoISO(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function generateTrackingNumber() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PDTS-${year}-${rand}`;
}

/* ---------- USERS: CRUD ---------- */
function dbGetAllUsers() { return loadDB().users; }

function dbCreateUser({ firstName, lastName, email, address }) {
  const db = loadDB();
  if (db.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    return { ok: false, error: "That email is already registered." };
  }
  const user = { id: db.nextUserId++, firstName, lastName, email, role: "customer", address: address || "", createdAt: new Date().toISOString() };
  db.users.push(user);
  saveDB(db);
  return { ok: true, user };
}

function dbUpdateUser(userId, { firstName, lastName, email, address }) {
  const db = loadDB();
  const dup = db.users.find(u => u.id !== userId && u.email.toLowerCase() === email.toLowerCase());
  if (dup) return { ok: false, error: "That email is used by another user." };
  const user = db.users.find(u => u.id === userId);
  if (!user) return { ok: false, error: "User not found." };
  Object.assign(user, { firstName, lastName, email, address });
  saveDB(db);
  return { ok: true, user };
}

function dbChangeDeliveryAddress(userId, newAddress) {
  const db = loadDB();
  const user = db.users.find(u => u.id === userId);
  if (!user) return { ok: false, error: "User not found." };
  user.address = newAddress;
  saveDB(db);
  return { ok: true, user };
}

function dbDeleteUser(userId) {
  const db = loadDB();
  db.users = db.users.filter(u => u.id !== userId);
  saveDB(db);
  return { ok: true };
}

/* ---------- PARCELS: CRUD ---------- */
function dbGetAllParcels() {
  const db = loadDB();
  const userMap = new Map(db.users.map(u => [u.id, `${u.firstName} ${u.lastName}`]));
  return db.parcels.map(p => ({
    ...p,
    senderName: userMap.get(p.senderId) || "Unknown",
    recipientName: userMap.get(p.recipientId) || "Unknown",
  }));
}

function dbCreateParcel({ itemName, senderId, recipientId, priority }) {
  const db = loadDB();
  const id = db.nextParcelId++;
  const trackingNumber = generateTrackingNumber();
  const now = new Date().toISOString();

  db.parcels.push({ id, trackingNumber, itemName, senderId: Number(senderId), recipientId: Number(recipientId), status: "Pending", priority, createdAt: now });
  db.history.push({ id: db.nextHistoryId++, parcelId: id, status: "Pending", location: "Admin Office", updatedBy: "Admin", updatedAt: now });

  saveDB(db);
  return { ok: true, trackingNumber };
}

function dbUpdateParcel(parcelId, { itemName, priority }) {
  const db = loadDB();
  const parcel = db.parcels.find(p => p.id === parcelId);
  if (!parcel) return { ok: false, error: "Parcel not found." };
  parcel.itemName = itemName;
  parcel.priority = priority;
  saveDB(db);
  return { ok: true };
}

function dbChangeParcelStatus(parcelId, newStatus, location) {
  const db = loadDB();
  const parcel = db.parcels.find(p => p.id === parcelId);
  if (!parcel) return { ok: false, error: "Parcel not found." };
  parcel.status = newStatus;
  db.history.push({ id: db.nextHistoryId++, parcelId, status: newStatus, location: location || "Admin Update", updatedBy: "Admin", updatedAt: new Date().toISOString() });
  saveDB(db);
  return { ok: true };
}

function dbDeleteParcel(parcelId) {
  const db = loadDB();
  db.parcels = db.parcels.filter(p => p.id !== parcelId);
  db.history = db.history.filter(h => h.parcelId !== parcelId);
  saveDB(db);
  return { ok: true };
}

/* ---------- REPORTS ---------- */
function dbGetReportCounts() {
  const parcels = loadDB().parcels;
  const count = status => parcels.filter(p => p.status === status).length;
  return {
    total: parcels.length,
    delivered: count("Delivered"),
    pending: count("Pending"),
    cancelled: count("Cancelled"),
    inTransit: parcels.filter(p => ["In Transit", "Out for Delivery", "Collected"].includes(p.status)).length,
  };
}


/* ════════════════════════════════════════════════════════
   SECTION 2: ALGORITHMS (pure functions, no DOM code)
   ════════════════════════════════════════════════════════ */


 /* BUBBLE SORT*/
 
function bubbleSortParcelsByDate(parcels, ascending = false) {
  const arr = [...parcels];
  const n = arr.length;
  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      const a = arr[j].createdAt;
      const b = arr[j + 1].createdAt;
      // ascending: push bigger items right (swap when left > right)
      // descending: push smaller items right (swap when left < right)
      const shouldSwap = ascending ? a > b : a < b;
      if (shouldSwap) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swapped = true;
      }
    }
    if (!swapped) break;
  }
  return arr;
}

/*SELECTION SORT */

function selectionSortUsersByName(users) {
  const arr = [...users];
  const n = arr.length;
  for (let i = 0; i < n; i++) {
    let smallestIdx = i;
    for (let j = i + 1; j < n; j++) {
      if (arr[j].firstName.toLowerCase() < arr[smallestIdx].firstName.toLowerCase()) smallestIdx = j;
    }
    if (smallestIdx !== i) [arr[i], arr[smallestIdx]] = [arr[smallestIdx], arr[i]];
  }
  return arr;
}

/*INSERTION SORT — sort parcels by delivery priority.*/
 
function insertionSortParcelsByPriority(parcels) {
  const rank = { "Same Day": 0, "Express": 1, "Standard": 2 };
  const arr = [...parcels];
  for (let i = 1; i < arr.length; i++) {
    const key = arr[i];
    const keyRank = rank[key.priority] ?? 3;
    let j = i - 1;
    while (j >= 0 && (rank[arr[j].priority] ?? 3) > keyRank) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = key;
  }
  return arr;
}

/*LINEAR SEARCH */

function linearSearch(items, keyword, fields) {
  const kw = keyword.toLowerCase().trim();
  if (!kw) return items;
  return items.filter(item => fields.some(field => String(item[field] ?? "").toLowerCase().includes(kw)));
}

/*BINARY SEARCH — find ONE parcel by its EXACT tracking number.*/
function binarySearchParcelByTracking(parcels, trackingNumber) {
  const sorted = [...parcels].sort((a, b) => a.trackingNumber.localeCompare(b.trackingNumber));
  const target = trackingNumber.trim().toUpperCase();
  let low = 0, high = sorted.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const midValue = sorted[mid].trackingNumber.toUpperCase();
    if (midValue === target) return sorted[mid];
    else if (midValue < target) low = mid + 1;
    else high = mid - 1;
  }
  return null;
}


/* ════════════════════════════════════════════════════════
   SECTION 3: UI STATE + RENDERING
   ════════════════════════════════════════════════════════ */

const STATUS_OPTIONS = ["Pending", "Collected", "In Transit", "Out for Delivery", "Delivered", "Cancelled"];

const STATUS_PILL_CLASS = {
  "Pending": "pill-pending", "Collected": "pill-transit", "In Transit": "pill-transit",
  "Out for Delivery": "pill-delivery", "Delivered": "pill-delivered", "Cancelled": "pill-cancelled",
};

const PAGE_INFO = {
  users: {
    title: "User Management",
    subtitle: "View, search, edit, delete users and manage delivery addresses",
    dsaNote: 'Search uses <code>Linear Search O(n)</code> · Sort uses <code>Selection Sort O(n²)</code>',
  },
  parcels: {
    title: "Parcel Management",
    subtitle: "View, search, create, edit, delete parcels and change delivery status",
    dsaNote: 'Search uses <code>Linear Search</code> · Exact lookup uses <code>Binary Search O(log n)</code> · Sort uses <code>Bubble Sort</code> / <code>Insertion Sort</code>',
  },
  reports: {
    title: "Reports",
    subtitle: "Total, delivered, pending and cancelled parcel counts",
    dsaNote: "Counts computed by filtering the parcels array — equivalent to SQL <code>COUNT()</code>",
  },
};

const state = {
  currentView: "users",
  userSearch: "",
  userSortAsc: true,
  parcelSearch: "",
  parcelSortMode: "date",
};

/* ---------- Navigation ---------- */
function switchView(viewId) {
  state.currentView = viewId;

  document.querySelectorAll(".nav-link").forEach(el => el.classList.toggle("active", el.dataset.view === viewId));
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("active", el.id === `view-${viewId}`));

  const info = PAGE_INFO[viewId];
  document.getElementById("page-title").textContent = info.title;
  document.getElementById("page-subtitle").textContent = info.subtitle;
  document.getElementById("dsa-note").innerHTML = `<span class="dsa-dot"></span><span>${info.dsaNote}</span>`;

  if (viewId === "users") renderUsersTable();
  if (viewId === "parcels") renderParcelsTable();
  if (viewId === "reports") renderReports();

  closeSidebarOnMobile();
}

function closeSidebarOnMobile() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebar-overlay").classList.remove("active");
}

/* ---------- Users Table ---------- */
function renderUsersTable() {
  let users = dbGetAllUsers();
  if (state.userSearch) users = linearSearch(users, state.userSearch, ["firstName", "lastName", "email"]);
  users = selectionSortUsersByName(users);
  if (!state.userSortAsc) users.reverse();

  const tbody = document.getElementById("users-tbody");
  tbody.innerHTML = "";

  if (users.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No users found.</td></tr>`;
  } else {
    users.forEach(u => tbody.appendChild(buildUserRow(u)));
  }

  document.getElementById("users-count-chip").textContent = `${users.length} user${users.length !== 1 ? "s" : ""}`;
  updateNavbarStat();
}

function buildUserRow(user) {
  const tr = document.createElement("tr");
  const roleClass = user.role === "admin" ? "pill-admin" : "pill-customer";
  tr.innerHTML = `
    <td>${escapeHTML(user.firstName)} ${escapeHTML(user.lastName)}</td>
    <td class="cell-muted">${escapeHTML(user.email)}</td>
    <td><span class="pill ${roleClass}">${user.role.toUpperCase()}</span></td>
    <td class="cell-muted">${escapeHTML(user.address || "—")}</td>
    <td class="cell-actions">
      <button class="btn btn-sm" data-action="edit-user" data-id="${user.id}">Edit</button>
      <button class="btn btn-amber btn-sm" data-action="address-user" data-id="${user.id}">Address</button>
      <button class="btn btn-danger btn-sm" data-action="delete-user" data-id="${user.id}">Delete</button>
    </td>
  `;
  return tr;
}

/* ---------- Parcels Table ---------- */
function renderParcelsTable(overrideList = null) {
  let parcels;
  if (overrideList) {
    parcels = overrideList;
  } else {
    parcels = dbGetAllParcels();
    if (state.parcelSearch) parcels = linearSearch(parcels, state.parcelSearch, ["itemName", "senderName", "recipientName"]);
    parcels = state.parcelSortMode === "date" ? bubbleSortParcelsByDate(parcels, false) : insertionSortParcelsByPriority(parcels);
  }

  const tbody = document.getElementById("parcels-tbody");
  tbody.innerHTML = "";

  if (parcels.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state">No parcels found.</td></tr>`;
  } else {
    parcels.forEach(p => tbody.appendChild(buildParcelRow(p)));
  }

  document.getElementById("parcels-count-chip").textContent = `${parcels.length} parcel${parcels.length !== 1 ? "s" : ""}`;
  updateNavbarStat();
}

function buildParcelRow(parcel) {
  const tr = document.createElement("tr");
  const pillClass = STATUS_PILL_CLASS[parcel.status] || "pill-pending";
  tr.innerHTML = `
    <td><span class="cell-mono">${escapeHTML(parcel.trackingNumber)}</span></td>
    <td>${escapeHTML(parcel.itemName)}</td>
    <td class="cell-muted">${escapeHTML(parcel.senderName)}</td>
    <td class="cell-muted">${escapeHTML(parcel.recipientName)}</td>
    <td><span class="pill ${pillClass}">${escapeHTML(parcel.status)}</span></td>
    <td class="cell-muted">${escapeHTML(parcel.priority)}</td>
    <td class="cell-actions">
      <button class="btn btn-sm" data-action="edit-parcel" data-id="${parcel.id}">Edit</button>
      <button class="btn btn-purple btn-sm" data-action="status-parcel" data-id="${parcel.id}">Status</button>
      <button class="btn btn-danger btn-sm" data-action="delete-parcel" data-id="${parcel.id}">Del</button>
    </td>
  `;
  return tr;
}

/* ---------- Reports ---------- */
function renderReports() {
  const counts = dbGetReportCounts();
  const maxVal = Math.max(counts.total, 1);

  document.getElementById("report-cards").innerHTML = `
    <div class="stat-card blue"><div class="stat-label">Total Parcels</div><div class="stat-value">${counts.total}</div><div class="stat-sub">All time</div></div>
    <div class="stat-card green"><div class="stat-label">Delivered</div><div class="stat-value">${counts.delivered}</div><div class="stat-sub">${pct(counts.delivered, counts.total)}% success rate</div></div>
    <div class="stat-card amber"><div class="stat-label">Pending</div><div class="stat-value">${counts.pending}</div><div class="stat-sub">Awaiting pickup</div></div>
    <div class="stat-card red"><div class="stat-label">Cancelled</div><div class="stat-value">${counts.cancelled}</div><div class="stat-sub">${pct(counts.cancelled, counts.total)}% cancellation</div></div>
  `;

  const bars = [
    { label: "Delivered", val: counts.delivered, color: "var(--green)" },
    { label: "Pending", val: counts.pending, color: "var(--amber)" },
    { label: "In Transit", val: counts.inTransit, color: "var(--purple)" },
    { label: "Cancelled", val: counts.cancelled, color: "var(--red)" },
  ];
  document.getElementById("report-bars").innerHTML = bars.map(b => `
    <div class="bar-row">
      <div class="bar-label">${b.label}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${(b.val / maxVal) * 100}%; background:${b.color}"></div></div>
      <div class="bar-value">${b.val}</div>
    </div>
  `).join("");

  updateNavbarStat();
}

function updateNavbarStat() {
  const counts = dbGetReportCounts();
  document.querySelector("#nav-total-parcels .navbar-stat-value").textContent = counts.total;
}

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

/* ---------- Toasts ---------- */
function showToast(message, isError = false) {
  const stack = document.getElementById("toast-stack");
  const toast = document.createElement("div");
  toast.className = "toast" + (isError ? " error" : "");
  toast.textContent = message;
  stack.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

/* ---------- Global navbar search ---------- */
function runGlobalSearch(keyword) {
  if (state.currentView === "users") {
    document.getElementById("user-search-input").value = keyword;
    state.userSearch = keyword;
    renderUsersTable();
  } else if (state.currentView === "parcels") {
    document.getElementById("parcel-search-input").value = keyword;
    state.parcelSearch = keyword;
    renderParcelsTable();
  }
}


/* ════════════════════════════════════════════════════════
   SECTION 4: MODALS
   ════════════════════════════════════════════════════════ */

function openModal(id) { document.getElementById(id).classList.add("active"); }
function closeModal(id) { document.getElementById(id).classList.remove("active"); }

let editingUserId = null;

function openUserForm(userId = null) {
  editingUserId = userId;
  const isEdit = userId !== null;
  document.getElementById("user-modal-title").textContent = isEdit ? "Edit User" : "Create New User";

  if (isEdit) {
    const user = dbGetAllUsers().find(u => u.id === userId);
    document.getElementById("user-first-name").value = user.firstName;
    document.getElementById("user-last-name").value = user.lastName;
    document.getElementById("user-email").value = user.email;
    document.getElementById("user-address").value = user.address || "";
  } else {
    ["user-first-name", "user-last-name", "user-email", "user-address"].forEach(id => document.getElementById(id).value = "");
  }
  openModal("user-modal");
}

function saveUserForm() {
  const firstName = document.getElementById("user-first-name").value.trim();
  const lastName = document.getElementById("user-last-name").value.trim();
  const email = document.getElementById("user-email").value.trim();
  const address = document.getElementById("user-address").value.trim();

  if (!firstName || !lastName || !email) { showToast("First name, last name and email are required.", true); return; }

  const result = editingUserId ? dbUpdateUser(editingUserId, { firstName, lastName, email, address }) : dbCreateUser({ firstName, lastName, email, address });
  if (!result.ok) { showToast(result.error, true); return; }

  closeModal("user-modal");
  showToast(editingUserId ? "User updated." : "User created.");
  renderUsersTable();
}

let editingAddressUserId = null;

function openAddressForm(userId) {
  editingAddressUserId = userId;
  const user = dbGetAllUsers().find(u => u.id === userId);
  document.getElementById("address-modal-name").textContent = `${user.firstName} ${user.lastName}`;
  document.getElementById("address-input").value = user.address || "";
  openModal("address-modal");
}

function saveAddressForm() {
  const newAddress = document.getElementById("address-input").value.trim();
  dbChangeDeliveryAddress(editingAddressUserId, newAddress);
  closeModal("address-modal");
  showToast("Delivery address updated.");
  renderUsersTable();
}

let editingParcelId = null;

function openParcelForm(parcelId = null) {
  editingParcelId = parcelId;
  const isEdit = parcelId !== null;
  document.getElementById("parcel-modal-title").textContent = isEdit ? "Edit Parcel" : "Create New Parcel";

  const senderGroup = document.getElementById("parcel-sender-group");
  const recipientGroup = document.getElementById("parcel-recipient-group");
  senderGroup.style.display = isEdit ? "none" : "block";
  recipientGroup.style.display = isEdit ? "none" : "block";

  const users = dbGetAllUsers();
  const options = users.map(u => `<option value="${u.id}">${escapeHTML(u.firstName)} ${escapeHTML(u.lastName)}</option>`).join("");
  document.getElementById("parcel-sender").innerHTML = options;
  document.getElementById("parcel-recipient").innerHTML = options;

  if (isEdit) {
    const parcel = dbGetAllParcels().find(p => p.id === parcelId);
    document.getElementById("parcel-item-name").value = parcel.itemName;
    document.getElementById("parcel-priority").value = parcel.priority;
  } else {
    document.getElementById("parcel-item-name").value = "";
    document.getElementById("parcel-priority").value = "Standard";
  }
  openModal("parcel-modal");
}

function saveParcelForm() {
  const itemName = document.getElementById("parcel-item-name").value.trim();
  const priority = document.getElementById("parcel-priority").value;
  if (!itemName) { showToast("Item name is required.", true); return; }

  if (editingParcelId) {
    dbUpdateParcel(editingParcelId, { itemName, priority });
    showToast("Parcel updated.");
  } else {
    const senderId = document.getElementById("parcel-sender").value;
    const recipientId = document.getElementById("parcel-recipient").value;
    const result = dbCreateParcel({ itemName, senderId, recipientId, priority });
    showToast(`Parcel created. Tracking #: ${result.trackingNumber}`);
  }

  closeModal("parcel-modal");
  renderParcelsTable();
}

let editingStatusParcelId = null;

function openStatusForm(parcelId) {
  editingStatusParcelId = parcelId;
  const parcel = dbGetAllParcels().find(p => p.id === parcelId);
  document.getElementById("status-modal-tracking").textContent = parcel.trackingNumber;
  document.getElementById("status-select").value = parcel.status;
  document.getElementById("status-location").value = "";
  openModal("status-modal");
}

function saveStatusForm() {
  const newStatus = document.getElementById("status-select").value;
  const location = document.getElementById("status-location").value.trim();
  dbChangeParcelStatus(editingStatusParcelId, newStatus, location || "Admin Update");
  closeModal("status-modal");
  showToast(`Status changed to "${newStatus}".`);
  renderParcelsTable();
}

function deleteUser(userId) {
  const user = dbGetAllUsers().find(u => u.id === userId);
  if (confirm(`Delete ${user.firstName} ${user.lastName}? This cannot be undone.`)) {
    dbDeleteUser(userId);
    showToast("User deleted.");
    renderUsersTable();
  }
}

function deleteParcel(parcelId) {
  const parcel = dbGetAllParcels().find(p => p.id === parcelId);
  if (confirm(`Delete parcel ${parcel.trackingNumber}?`)) {
    dbDeleteParcel(parcelId);
    showToast("Parcel deleted.");
    renderParcelsTable();
  }
}

function runBinarySearchJump() {
  const value = document.getElementById("tracking-jump-input").value.trim();
  if (!value) { renderParcelsTable(); return; }

  const allParcels = dbGetAllParcels();
  const result = binarySearchParcelByTracking(allParcels, value);

  if (result) {
    renderParcelsTable([result]);
    showToast(`Found via binary search: O(log n)`);
  } else {
    showToast(`No parcel found with tracking number "${value}".`, true);
    renderParcelsTable([]);
  }
}


/* ════════════════════════════════════════════════════════
   SECTION 5: EVENT WIRING
   ════════════════════════════════════════════════════════ */

document.addEventListener("DOMContentLoaded", () => {
  seedDemoData();

  // sidebar nav links
  document.querySelectorAll(".nav-link").forEach(el => {
    el.addEventListener("click", e => {
      e.preventDefault();
      switchView(el.dataset.view);
    });
  });

  // mobile sidebar toggle
  document.getElementById("menu-toggle-btn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebar-overlay").classList.add("active");
  });
  document.getElementById("sidebar-close-btn").addEventListener("click", closeSidebarOnMobile);
  document.getElementById("sidebar-overlay").addEventListener("click", closeSidebarOnMobile);

  // navbar global search
  document.getElementById("global-search").addEventListener("input", e => runGlobalSearch(e.target.value));

  // Users tab controls
  document.getElementById("user-search-input").addEventListener("input", e => {
    state.userSearch = e.target.value;
    renderUsersTable();
  });
  document.getElementById("user-sort-btn").addEventListener("click", () => {
    state.userSortAsc = !state.userSortAsc;
    document.getElementById("user-sort-btn").textContent = state.userSortAsc ? "Sort A→Z" : "Sort Z→A";
    renderUsersTable();
  });
  document.getElementById("new-user-btn").addEventListener("click", () => openUserForm());

  // Parcels tab controls
  document.getElementById("parcel-search-input").addEventListener("input", e => {
    state.parcelSearch = e.target.value;
    renderParcelsTable();
  });
  document.getElementById("sort-date-btn").addEventListener("click", () => { state.parcelSortMode = "date"; renderParcelsTable(); });
  document.getElementById("sort-priority-btn").addEventListener("click", () => { state.parcelSortMode = "priority"; renderParcelsTable(); });
  document.getElementById("new-parcel-btn").addEventListener("click", () => openParcelForm());
  document.getElementById("tracking-jump-btn").addEventListener("click", runBinarySearchJump);
  document.getElementById("tracking-jump-input").addEventListener("keydown", e => { if (e.key === "Enter") runBinarySearchJump(); });

  // table action buttons (event delegation)
  document.getElementById("users-tbody").addEventListener("click", e => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.action === "edit-user") openUserForm(id);
    if (btn.dataset.action === "address-user") openAddressForm(id);
    if (btn.dataset.action === "delete-user") deleteUser(id);
  });

  document.getElementById("parcels-tbody").addEventListener("click", e => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.action === "edit-parcel") openParcelForm(id);
    if (btn.dataset.action === "status-parcel") openStatusForm(id);
    if (btn.dataset.action === "delete-parcel") deleteParcel(id);
  });

  // modal save/close
  document.getElementById("user-save-btn").addEventListener("click", saveUserForm);
  document.getElementById("address-save-btn").addEventListener("click", saveAddressForm);
  document.getElementById("parcel-save-btn").addEventListener("click", saveParcelForm);
  document.getElementById("status-save-btn").addEventListener("click", saveStatusForm);

  document.querySelectorAll("[data-close-modal]").forEach(el => {
    el.addEventListener("click", () => closeModal(el.dataset.closeModal));
  });
  document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("click", e => { if (e.target === overlay) overlay.classList.remove("active"); });
  });

  switchView("users");
});