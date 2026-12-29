import { getCollectionRecords, getCollectionState } from './api.js';
import { deleteRecord, getData, normalizeText, saveData, updateRecord } from './storage.js';

const ROLE_LABELS = { student: 'Sinh viên', teacher: 'Giảng viên', admin: 'Quản trị viên' };

function escapeHtml(value) {
  return normalizeText(String(value ?? '')).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function renderAdminDashboard() {
  const stats = document.querySelector('#admin-stats');
  if (!stats) return;
  const users = getData('users', []);
  const concepts = getCollectionRecords('concepts');
  const exercises = getCollectionRecords('exercises');
  const simulations = getData('simulations', []);
  const submissions = getData('submissions', []);
  stats.innerHTML = [
    ['Tổng người dùng', users.length],
    ['Sinh viên', users.filter(user => user.role === 'student').length],
    ['Giảng viên', users.filter(user => user.role === 'teacher').length],
    ['Giảng viên chờ duyệt', users.filter(user => user.role === 'teacher' && user.status === 'pending').length],
    ['Bài tập', getCollectionState('exercises').status === 'error' ? '—' : exercises.length],
    ['Khái niệm', getCollectionState('concepts').status === 'error' ? '—' : concepts.length],
    ['Mô phỏng', simulations.length]
  ].map(([label, value]) => `<article><span>${label}</span><strong>${value}</strong></article>`).join('');
  document.querySelector('#admin-role-breakdown').innerHTML = Object.entries(ROLE_LABELS).map(([role, label]) => {
    const count = users.filter(user => user.role === role).length;
    const percent = users.length ? count / users.length * 100 : 0;
    return `<div class="role-row"><span>${label}</span><div class="bar-track"><i style="width:${percent}%"></i></div><strong>${count}</strong></div>`;
  }).join('') + `<p class="admin-content-count">${submissions.length} bài nộp đã được ghi nhận.</p>`;
}

function renderUsers() {
  const body = document.querySelector('#user-table-body');
  if (!body) return;
  const query = normalizeText(document.querySelector('#user-search').value.trim()).toLocaleLowerCase('vi');
  const role = document.querySelector('#user-role-filter').value;
  const status = document.querySelector('#user-status-filter').value;
  const visibleUsers = getData('users', []).filter(user => {
    const matchesQuery = `${user.name} ${user.email}`.toLocaleLowerCase('vi').includes(query);
    return matchesQuery && (!role || user.role === role) && (!status || user.status === status);
  });
  body.innerHTML = visibleUsers.map(user => `<tr>
    <td><input class="admin-user-edit" data-field="name" data-id="${user.id}" value="${escapeHtml(user.name)}" aria-label="Họ tên"></td>
    <td>${escapeHtml(user.email)}</td>
    <td><select class="admin-role-edit" data-id="${user.id}" aria-label="Vai trò">${Object.entries(ROLE_LABELS).map(([key, label]) => `<option value="${key}" ${user.role === key ? 'selected' : ''}>${label}</option>`).join('')}</select></td>
    <td><span class="status-pill ${user.status === 'inactive' ? 'status-inactive' : user.status === 'pending' ? 'status-pending' : ''}">${user.status === 'pending' ? 'Chờ duyệt' : user.status === 'inactive' ? 'Tạm khóa' : 'Hoạt động'}</span></td>
    <td>${user.role === 'teacher' && user.status === 'pending' ? `<button class="table-action" data-approve-user="${user.id}">Phê duyệt</button>` : ''}<button class="table-action" data-save-user="${user.id}">Lưu</button>${user.status !== 'pending' ? `<button class="table-action" data-toggle-user="${user.id}">${user.status === 'inactive' ? 'Kích hoạt' : 'Tạm khóa'}</button>` : ''}<button class="table-action danger" data-delete-user="${user.id}">Xóa</button></td>
  </tr>`).join('');
  document.querySelector('#user-empty').hidden = visibleUsers.length > 0;
}

function setupUserManagement() {
  const body = document.querySelector('#user-table-body');
  if (!body) return;
  ['#user-search', '#user-role-filter', '#user-status-filter'].forEach(selector => {
    document.querySelector(selector).addEventListener(selector === '#user-search' ? 'input' : 'change', renderUsers);
  });
  body.addEventListener('click', event => {
    const saveId = Number(event.target.dataset.saveUser);
    const toggleId = Number(event.target.dataset.toggleUser);
    const deleteId = Number(event.target.dataset.deleteUser);
    const approveId = Number(event.target.dataset.approveUser);
    const id = saveId || toggleId || deleteId || approveId;
    if (!id) return;
    const user = getData('users', []).find(item => item.id === id);
    if (!user) return;
    if (approveId) {
      if (user.role !== 'teacher' || user.status !== 'pending') { document.querySelector('#user-feedback').textContent = 'Yêu cầu này không còn ở trạng thái chờ duyệt.'; return; }
      updateRecord('users', { ...user, status: 'active', approvedAt: new Date().toISOString() });
      document.querySelector('#user-feedback').textContent = `Đã phê duyệt tài khoản giảng viên ${user.email}.`;
      renderUsers(); renderAdminDashboard();
      return;
    }
    if (deleteId) {
      if (user.role === 'admin') { document.querySelector('#user-feedback').textContent = 'Không thể xóa tài khoản quản trị.'; return; }
      if (window.confirm(`Xóa tài khoản ${user.email}?`)) {
        deleteRecord('users', id);
        document.querySelector('#user-feedback').textContent = 'Đã xóa tài khoản.';
        renderUsers(); renderAdminDashboard();
      }
      return;
    }
    if (toggleId) {
      if (user.role === 'admin') { document.querySelector('#user-feedback').textContent = 'Không thể tạm khóa tài khoản quản trị.'; return; }
      updateRecord('users', { ...user, status: user.status === 'inactive' ? 'active' : 'inactive' });
      document.querySelector('#user-feedback').textContent = 'Đã cập nhật trạng thái.';
      renderUsers(); renderAdminDashboard();
      return;
    }
    const row = event.target.closest('tr');
    const name = normalizeText(row.querySelector('.admin-user-edit').value.trim());
    const role = row.querySelector('.admin-role-edit').value;
    if (!name) { document.querySelector('#user-feedback').textContent = 'Tên người dùng không được để trống.'; return; }
    updateRecord('users', { ...user, name, role });
    document.querySelector('#user-feedback').textContent = 'Đã lưu thay đổi người dùng.';
    renderUsers(); renderAdminDashboard();
  });
  renderUsers();
}

function setupConfig() {
  const form = document.querySelector('#config-form');
  if (!form) return;
  const settings = getData('settings', { siteName: 'EconPlay', announcement: '', defaultTopic: 'Cung và cầu', maintenanceMode: false });
  form.elements.siteName.value = settings.siteName;
  form.elements.announcement.value = settings.announcement;
  form.elements.defaultTopic.value = settings.defaultTopic;
  form.elements.maintenanceMode.checked = Boolean(settings.maintenanceMode);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const siteName = normalizeText(form.elements.siteName.value.trim());
    if (!siteName) { document.querySelector('#config-feedback').textContent = 'Tên website không được để trống.'; return; }
    saveData('settings', {
      siteName,
      announcement: normalizeText(form.elements.announcement.value.trim()),
      defaultTopic: normalizeText(form.elements.defaultTopic.value),
      maintenanceMode: form.elements.maintenanceMode.checked
    });
    document.querySelector('#config-feedback').textContent = 'Đã lưu cấu hình hệ thống.';
  });
}

export function setupAdmin() {
  renderAdminDashboard();
  setupUserManagement();
  setupConfig();
}
