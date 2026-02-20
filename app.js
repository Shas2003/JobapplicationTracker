/* ===================================================
   JobTrackr – Application Logic
   Stores data in localStorage under key "jt_apps"
   =================================================== */

'use strict';

// ── State ─────────────────────────────────────────────────
const SESSION_KEY = 'jt_session';
let STORAGE_KEY = 'jt_apps'; // overridden after session loads
let apps = [];
let filterStatus = 'all';
let searchQuery = '';
let pendingDeleteId = null;

// ── Colour palette for company initials logos ────────────
const LOGO_PALETTES = [
    ['#6c63ff', '#1a1a3f'], ['#3b82f6', '#0c1a3f'], ['#10b981', '#0a2a1e'],
    ['#f59e0b', '#2a1a04'], ['#ef4444', '#2a0a0a'], ['#8b5cf6', '#1a0a3f'],
    ['#06b6d4', '#042a30'], ['#ec4899', '#2a0a1e'], ['#14b8a6', '#052a28'],
    ['#f97316', '#2a0f00'],
];
function logoColors(name) {
    const i = name.charCodeAt(0) % LOGO_PALETTES.length;
    return LOGO_PALETTES[i];
}
function initials(name) {
    return name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

// ── Date helpers ─────────────────────────────────────────
function todayStr() {
    return new Date().toISOString().slice(0, 10);
}
function fmtDate(d) {
    if (!d) return '';
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── Storage ───────────────────────────────────────────────
function load() {
    try { apps = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { apps = []; }
}
function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
}

// ── Render ────────────────────────────────────────────────
function getFiltered() {
    return apps.filter(a => {
        const matchStatus = filterStatus === 'all' || a.status === filterStatus;
        const q = searchQuery.toLowerCase();
        const matchSearch = !q
            || a.company.toLowerCase().includes(q)
            || a.role.toLowerCase().includes(q)
            || (a.location || '').toLowerCase().includes(q);
        return matchStatus && matchSearch;
    });
}

function renderStats() {
    const counts = { Applied: 0, Interview: 0, Offer: 0, Rejected: 0 };
    apps.forEach(a => { if (counts[a.status] !== undefined) counts[a.status]++; });
    document.getElementById('countAll').textContent = apps.length;
    document.getElementById('countApplied').textContent = counts.Applied;
    document.getElementById('countInterview').textContent = counts.Interview;
    document.getElementById('countOffer').textContent = counts.Offer;
    document.getElementById('countRejected').textContent = counts.Rejected;
}

function renderCards() {
    const grid = document.getElementById('appsGrid');
    const empty = document.getElementById('emptyState');
    const list = getFiltered();

    // Sort newest first
    list.sort((a, b) => (b.appDate || '').localeCompare(a.appDate || ''));

    grid.innerHTML = '';
    if (!list.length) { empty.style.display = 'block'; return; }
    empty.style.display = 'none';

    list.forEach((app, idx) => {
        const card = document.createElement('div');
        card.className = 'app-card';
        card.dataset.status = app.status;
        card.style.animationDelay = `${idx * 0.04}s`;

        const [fg, bg] = logoColors(app.company);
        const urlBtn = app.jobUrl
            ? `<button class="card-btn card-btn-link" onclick="openUrl('${CSS.escape(app.jobUrl)}')">
           <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
             <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
             <polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
           </svg>Job Link</button>`
            : '';

        const metaPills = [
            app.location ? `<span class="meta-pill"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${escHtml(app.location)}</span>` : '',
            app.jobType ? `<span class="meta-pill"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>${escHtml(app.jobType)}</span>` : '',
            app.salary ? `<span class="meta-pill"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>${escHtml(app.salary)}</span>` : '',
            app.appDate ? `<span class="meta-pill"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>${fmtDate(app.appDate)}</span>` : '',
        ].filter(Boolean).join('');

        card.innerHTML = `
      <div class="card-top">
        <div class="company-logo" style="background:${bg};color:${fg}">${initials(app.company)}</div>
        <div class="card-title-group">
          <div class="card-company">${escHtml(app.company)}</div>
          <div class="card-role">${escHtml(app.role)}</div>
        </div>
        <span class="status-badge badge-${app.status}">${app.status}</span>
      </div>
      ${metaPills ? `<div class="card-meta">${metaPills}</div>` : ''}
      ${app.notes ? `<div class="card-notes">${escHtml(app.notes)}</div>` : ''}
      <div class="card-actions">
        <button class="card-btn card-btn-edit" onclick="editApp('${app.id}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>Edit</button>
        ${urlBtn}
        <button class="card-btn card-btn-delete" onclick="confirmDelete('${app.id}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6"/><path d="M14 11v6"/>
            <path d="M9 6V4h6v2"/>
          </svg>Delete</button>
      </div>`;
        grid.appendChild(card);
    });
}

function render() {
    renderStats();
    renderCards();
    updateFilterActiveState();
}

function updateFilterActiveState() {
    document.querySelectorAll('.filter-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.status === filterStatus);
    });
    document.querySelectorAll('.stat-card').forEach(card => {
        const cf = card.dataset.filter;
        card.classList.toggle('active',
            (cf === 'all' && filterStatus === 'all') || cf === filterStatus
        );
    });
}

// ── Utility ───────────────────────────────────────────────
function escHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function openUrl(url) {
    window.open(url, '_blank', 'noopener,noreferrer');
}

// ── Modal helpers ─────────────────────────────────────────
function openModal() {
    const overlay = document.getElementById('modalOverlay');
    overlay.classList.add('open');
    setTimeout(() => document.getElementById('company').focus(), 100);
}
function closeModal() {
    document.getElementById('modalOverlay').classList.remove('open');
    resetForm();
}
function openDeleteModal() {
    document.getElementById('deleteOverlay').classList.add('open');
}
function closeDeleteModal() {
    document.getElementById('deleteOverlay').classList.remove('open');
    pendingDeleteId = null;
}

function resetForm() {
    document.getElementById('appForm').reset();
    document.getElementById('editId').value = '';
    document.getElementById('modalTitle').textContent = 'Add Application';
    document.getElementById('saveBtn').textContent = 'Save Application';
    clearErrors();
}
function clearErrors() {
    document.querySelectorAll('.form-group input, .form-group select').forEach(el => {
        el.classList.remove('error');
    });
}

// ── Toast ─────────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'success') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = `toast toast-${type} show`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('show'); }, 2800);
}

// ── CRUD ──────────────────────────────────────────────────
function saveApp(e) {
    e.preventDefault();
    clearErrors();
    const company = document.getElementById('company').value.trim();
    const role = document.getElementById('role').value.trim();
    const appDate = document.getElementById('appDate').value;
    const status = document.getElementById('status').value;

    let hasErr = false;
    if (!company) { document.getElementById('company').classList.add('error'); hasErr = true; }
    if (!role) { document.getElementById('role').classList.add('error'); hasErr = true; }
    if (!appDate) { document.getElementById('appDate').classList.add('error'); hasErr = true; }
    if (!status) { document.getElementById('status').classList.add('error'); hasErr = true; }
    if (hasErr) return;

    const editId = document.getElementById('editId').value;
    const payload = {
        company,
        role,
        appDate,
        status,
        location: document.getElementById('location').value.trim(),
        jobType: document.getElementById('jobType').value,
        salary: document.getElementById('salary').value.trim(),
        jobUrl: document.getElementById('jobUrl').value.trim(),
        notes: document.getElementById('notes').value.trim(),
        updatedAt: new Date().toISOString(),
    };

    if (editId) {
        const idx = apps.findIndex(a => a.id === editId);
        if (idx !== -1) {
            apps[idx] = { ...apps[idx], ...payload };
            showToast('Application updated!', 'success');
        }
    } else {
        payload.id = crypto.randomUUID();
        payload.createdAt = new Date().toISOString();
        apps.push(payload);
        showToast('Application added!', 'success');
    }

    save();
    closeModal();
    render();
}

function editApp(id) {
    const app = apps.find(a => a.id === id);
    if (!app) return;
    document.getElementById('editId').value = app.id;
    document.getElementById('company').value = app.company;
    document.getElementById('role').value = app.role;
    document.getElementById('appDate').value = app.appDate;
    document.getElementById('status').value = app.status;
    document.getElementById('location').value = app.location || '';
    document.getElementById('jobType').value = app.jobType || '';
    document.getElementById('salary').value = app.salary || '';
    document.getElementById('jobUrl').value = app.jobUrl || '';
    document.getElementById('notes').value = app.notes || '';
    document.getElementById('modalTitle').textContent = 'Edit Application';
    document.getElementById('saveBtn').textContent = 'Update Application';
    openModal();
}

function confirmDelete(id) {
    pendingDeleteId = id;
    openDeleteModal();
}
function deleteApp() {
    if (!pendingDeleteId) return;
    apps = apps.filter(a => a.id !== pendingDeleteId);
    save();
    closeDeleteModal();
    render();
    showToast('Application deleted.', 'delete');
}

// ── Filter ────────────────────────────────────────────────
function setFilter(status) {
    filterStatus = status;
    render();
}

// ── Boot ──────────────────────────────────────────────────
function init() {
    // ── Session check ─────────────────────────────────────
    let session;
    try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { }
    if (!session || !session.username) {
        window.location.replace('login.html');
        return;
    }
    // Per-user storage key so each account has its own applications
    STORAGE_KEY = `jt_apps_${session.username}`;

    // Populate user menu
    const initials = session.name
        .split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('userAvatar').textContent = initials;
    document.getElementById('userName').textContent = session.name;

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem(SESSION_KEY);
        window.location.replace('login.html');
    });

    load();

    // Default date = today
    document.getElementById('appDate').value = todayStr();

    // Header button
    document.getElementById('openModalBtn').addEventListener('click', () => {
        resetForm();
        document.getElementById('appDate').value = todayStr();
        openModal();
    });

    // Modal close
    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('cancelBtn').addEventListener('click', closeModal);
    document.getElementById('modalOverlay').addEventListener('click', e => {
        if (e.target === e.currentTarget) closeModal();
    });

    // Delete modal
    document.getElementById('deleteCloseBtn').addEventListener('click', closeDeleteModal);
    document.getElementById('deleteCancelBtn').addEventListener('click', closeDeleteModal);
    document.getElementById('deleteConfirmBtn').addEventListener('click', deleteApp);
    document.getElementById('deleteOverlay').addEventListener('click', e => {
        if (e.target === e.currentTarget) closeDeleteModal();
    });

    // Form submit
    document.getElementById('appForm').addEventListener('submit', saveApp);

    // Filter tabs
    document.getElementById('filterTabs').addEventListener('click', e => {
        const tab = e.target.closest('.filter-tab');
        if (tab) setFilter(tab.dataset.status);
    });

    // Stat cards as filter chips
    document.getElementById('statsSection').addEventListener('click', e => {
        const card = e.target.closest('.stat-card');
        if (card) setFilter(card.dataset.filter);
    });

    // Search
    document.getElementById('searchInput').addEventListener('input', e => {
        searchQuery = e.target.value;
        render();
    });

    // ESC to close
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            closeModal();
            closeDeleteModal();
        }
    });

    render();
}

document.addEventListener('DOMContentLoaded', init);
