import { getData, hasData, saveData, normalizeData } from './storage.js';

const DEMO_USERS = [
  { id: 1, name: 'Nguyễn Minh Anh', email: 'student@econplay.vn', password: '123456', role: 'student', status: 'active' },
  { id: 2, name: 'Trần Hoàng Nam', email: 'teacher@econplay.vn', password: '123456', role: 'teacher', status: 'active' },
  { id: 3, name: 'Lê Thu Hà', email: 'admin@econplay.vn', password: '123456', role: 'admin', status: 'active' }
];

export function seedUsers() {
  if (!hasData('users')) saveData('users', DEMO_USERS);
}

export function getCurrentUser() {
  try { return normalizeData(JSON.parse(localStorage.getItem('econplay_currentUser'))) || null; } catch { return null; }
}

export function login(email, password) {
  const normalizedEmail = email.normalize('NFC');
  const candidate = getData('users', DEMO_USERS).find(item => item.email.toLowerCase() === normalizedEmail.toLowerCase() && item.password === password);
  if (candidate?.role === 'teacher' && candidate.status === 'pending') return { pendingApproval: true };
  const user = candidate?.status === 'active' ? candidate : null;
  if (!user) return null;
  const sessionUser = { id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar || '' };
  localStorage.setItem('econplay_currentUser', JSON.stringify(normalizeData(sessionUser)));
  return sessionUser;
}

export function registerUser({ name, email, password, role = 'student' }) {
  name = name.normalize('NFC');
  email = email.normalize('NFC');
  if (!['student', 'teacher'].includes(role)) return { error: 'Vai trò đăng ký không hợp lệ.' };
  const users = getData('users', DEMO_USERS);
  if (users.some(user => user.email.toLowerCase() === email.toLowerCase())) return { error: 'Email này đã được đăng ký.' };
  const user = { id: Math.max(0, ...users.map(item => item.id)) + 1, name, email, password, role, status: role === 'teacher' ? 'pending' : 'active', avatar: '', phone: '' };
  saveData('users', [...users, user]);
  return { user, pendingApproval: role === 'teacher' };
}

export function dashboardForRole(role) {
  const destinations = { student: 'student-dashboard.html', teacher: 'teacher-dashboard.html', admin: 'admin-dashboard.html' };
  return destinations[role] || 'index.html';
}

export function logout() { localStorage.removeItem('econplay_currentUser'); window.location.href = 'index.html'; }
