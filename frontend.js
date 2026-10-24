// frontend.js - Modern API Helper & UI Controller for Hostel Management System

// Auto-detect base API URL (supports local dev server & custom ports)
const API_BASE = window.location.origin.includes(':5500') || window.location.port === '5500' 
  ? window.location.origin 
  : 'http://localhost:5500';

// ===== API REQUEST HELPERS =====
async function apiGet(path) {
  try {
    const res = await fetch(API_BASE + path, {
      headers: { 'Accept': 'application/json' }
    });
    return await res.json();
  } catch (e) {
    console.error('apiGet error on ' + path, e);
    showToast('Failed to connect to backend server. Make sure node server.js is running.', 'error');
    return null;
  }
}

async function apiPost(path, body) {
  try {
    const res = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    });
    return await res.json();
  } catch (e) {
    console.error('apiPost error on ' + path, e);
    showToast('Network error while submitting data.', 'error');
    return null;
  }
}

async function apiPut(path, body) {
  try {
    const res = await fetch(API_BASE + path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    });
    return await res.json();
  } catch (e) {
    console.error('apiPut error on ' + path, e);
    showToast('Network error while updating data.', 'error');
    return null;
  }
}

async function apiDelete(path) {
  try {
    const res = await fetch(API_BASE + path, {
      method: 'DELETE',
      headers: { 'Accept': 'application/json' }
    });
    return await res.json();
  } catch (e) {
    console.error('apiDelete error on ' + path, e);
    showToast('Network error while deleting.', 'error');
    return null;
  }
}

// ===== MODERN TOAST NOTIFICATIONS =====
function showToast(message, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <span class="toast-msg">${message}</span>
  `;

  container.appendChild(toast);

  // Trigger animation
  setTimeout(() => toast.classList.add('show'), 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Legacy helper for inline messages
function showMsg(id, text, isError) {
  const el = document.getElementById(id);
  if (!el) {
    showToast(text, isError ? 'error' : 'success');
    return;
  }
  el.textContent = text;
  el.className = 'msg ' + (isError ? 'msg-error' : 'msg-success');
  setTimeout(() => { el.textContent = ''; el.className = 'msg'; }, 4000);
}

// ===== MODAL CONTROLLERS =====
function openModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.add('active');
    document.body.classList.add('modal-open');
  }
}

function closeModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.remove('active');
    document.body.classList.remove('modal-open');
  }
}

// Close modals when clicking backdrop
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-backdrop')) {
    e.target.classList.remove('active');
    document.body.classList.remove('modal-open');
  }
});

// ===== AUTH SESSION HELPERS =====
function getAdmin() {
  try {
    return JSON.parse(localStorage.getItem('adminData') || 'null');
  } catch (e) {
    return null;
  }
}

function setAdmin(admin, token) {
  localStorage.setItem('adminData', JSON.stringify(admin));
  localStorage.setItem('adminToken', token);
}

function logoutAdmin() {
  localStorage.removeItem('adminData');
  localStorage.removeItem('adminToken');
  location.href = 'admin-login.html';
}

function getStudent() {
  try {
    return JSON.parse(localStorage.getItem('studentData') || 'null');
  } catch (e) {
    return null;
  }
}

function setStudent(student, token) {
  localStorage.setItem('studentData', JSON.stringify(student));
  localStorage.setItem('studentToken', token);
}

function logoutStudent() {
  localStorage.removeItem('studentData');
  localStorage.removeItem('studentToken');
  location.href = 'student-login.html';
}

// ===== FORMATTING UTILITIES =====
function formatCurrency(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
