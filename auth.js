/* ===================================================
   JobTrackr – Auth Logic (login.html)
   =================================================== */
'use strict';

const USERS_KEY = 'jt_users';
const SESSION_KEY = 'jt_session';

// ── Helpers ───────────────────────────────────────────────
function getUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY)) || {}; }
    catch { return {}; }
}
function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}
function setSession(username, name) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ username, name }));
}

// Simple hash — good enough for localStorage security model
async function hashPwd(pwd) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pwd));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ── Tab switching ─────────────────────────────────────────
function switchTab(tab) {
    const isLogin = tab === 'login';
    document.getElementById('loginForm').classList.toggle('hidden', !isLogin);
    document.getElementById('registerForm').classList.toggle('hidden', isLogin);
    document.getElementById('tabLogin').classList.toggle('active', isLogin);
    document.getElementById('tabRegister').classList.toggle('active', !isLogin);
    clearError('loginError');
    clearError('registerError');
}
window.switchTab = switchTab;

// ── Error display ─────────────────────────────────────────
function showError(id, msg) {
    const el = document.getElementById(id);
    el.textContent = msg;
    el.classList.add('visible');
}
function clearError(id) {
    const el = document.getElementById(id);
    el.textContent = '';
    el.classList.remove('visible');
}

// ── Toast ─────────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'success') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = `toast toast-${type} show`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

// ── Password strength ─────────────────────────────────────
function evalStrength(pwd) {
    let score = 0;
    if (pwd.length >= 4) score++;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
}
function updateStrength(pwd) {
    const fill = document.getElementById('strengthFill');
    const label = document.getElementById('strengthLabel');
    const wrap = document.getElementById('pwdStrength');

    if (!pwd) { wrap.classList.remove('visible'); return; }
    wrap.classList.add('visible');

    const score = evalStrength(pwd);
    const levels = [
        { pct: '15%', color: '#ef4444', text: 'Weak' },
        { pct: '35%', color: '#ef4444', text: 'Weak' },
        { pct: '55%', color: '#f59e0b', text: 'Fair' },
        { pct: '75%', color: '#3b82f6', text: 'Good' },
        { pct: '100%', color: '#10b981', text: 'Strong' },
    ];
    const l = levels[Math.min(score, levels.length - 1)];
    fill.style.width = l.pct;
    fill.style.background = l.color;
    label.style.color = l.color;
    label.textContent = l.text;
}

// ── Toggle password visibility ────────────────────────────
function bindToggle(btnId, inputId) {
    document.getElementById(btnId).addEventListener('click', () => {
        const inp = document.getElementById(inputId);
        inp.type = inp.type === 'password' ? 'text' : 'password';
    });
}

// ── Login ─────────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    clearError('loginError');
    const username = document.getElementById('loginUsername').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;

    if (!username || !password) {
        showError('loginError', 'Please fill in all fields.');
        return;
    }

    const users = getUsers();
    if (!users[username]) {
        showError('loginError', 'No account found with that username.');
        return;
    }

    const hash = await hashPwd(password);
    if (users[username].hash !== hash) {
        showError('loginError', 'Incorrect password. Please try again.');
        return;
    }

    setSession(username, users[username].name);
    showToast(`Welcome back, ${users[username].name}! 👋`, 'success');
    setTimeout(() => { window.location.href = 'index.html'; }, 700);
});

// ── Register ──────────────────────────────────────────────
document.getElementById('registerForm').addEventListener('submit', async e => {
    e.preventDefault();
    clearError('registerError');
    const name = document.getElementById('regName').value.trim();
    const username = document.getElementById('regUsername').value.trim().toLowerCase();
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regConfirm').value;

    if (!name || !username || !password || !confirm) {
        showError('registerError', 'Please fill in all fields.'); return;
    }
    if (username.length < 3) {
        showError('registerError', 'Username must be at least 3 characters.'); return;
    }

    if (password.length < 4) {
        showError('registerError', 'Password must be at least 4 characters.'); return;
    }
    if (password !== confirm) {
        showError('registerError', 'Passwords do not match.'); return;
    }

    const users = getUsers();
    if (users[username]) {
        showError('registerError', 'That username is already taken. Choose another.'); return;
    }

    const hash = await hashPwd(password);
    users[username] = { name, hash, createdAt: new Date().toISOString() };
    saveUsers(users);
    setSession(username, name);
    showToast(`Account created! Welcome, ${name}! 🎉`, 'success');
    setTimeout(() => { window.location.href = 'index.html'; }, 700);
});

// ── Bind helpers ──────────────────────────────────────────
document.getElementById('regPassword').addEventListener('input', e => updateStrength(e.target.value));
bindToggle('toggleLoginPwd', 'loginPassword');
bindToggle('toggleRegPwd', 'regPassword');

// ── If already logged in, skip to app ────────────────────
(function () {
    try {
        const session = JSON.parse(localStorage.getItem(SESSION_KEY));
        if (session && session.username) window.location.href = 'index.html';
    } catch { }
})();
