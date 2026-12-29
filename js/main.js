import { seedUsers, getCurrentUser, login, registerUser, dashboardForRole, logout } from './auth.js';
import { calculateEquilibrium, setupGraph } from './graph.js';
import { setupSimulation } from './simulation.js';
import { setupExercise, renderResults } from './exercise.js';
import { normalizeText } from './storage.js';
import { setupTextNormalization } from './text-normalization.js';
import { initializeMockData, loadRemoteCollections } from './api.js';
import { setupTeacher } from './teacher.js';
import { setupAdmin } from './admin.js';
import { setupStudentDashboard } from './dashboard.js';
import { setupLearning } from './learning.js';
import { accountMenuMarkup, setupAccountMenu, setupProfilePage } from './profile.js';

try {
  await initializeMockData();
} catch (error) {
  console.error('Không tải được Mock API:', error);
}
seedUsers();

const page = document.body.dataset.page;
const remoteDataByPage = {
  'teacher-concepts': ['concepts'],
  'teacher-exercises': ['exercises'],
  'teacher-dashboard': ['concepts', 'exercises'],
  'admin-dashboard': ['concepts', 'exercises'],
  exercise: ['exercises']
};
const loadingMessage = document.querySelector('#concept-empty, #exercise-empty');
if (loadingMessage && remoteDataByPage[page]) {
  loadingMessage.textContent = 'Đang tải dữ liệu từ MockAPI.io…';
  loadingMessage.hidden = false;
}
await loadRemoteCollections(remoteDataByPage[page] || []);

function renderHeader() {
  const target = document.querySelector('[data-component="header"]');
  if (!target) return;
  const user = getCurrentUser();
  const learningLinks = user?.role === 'student' ? `<a href="student-courses.html">Giáo trình</a><a href="student-graph.html">Biểu đồ</a><a href="student-market-sim.html">Mô phỏng</a><a href="student-exercise.html">Bài tập</a><a href="student-result.html">Kết quả</a>` : '';
  const teacherLinks = user?.role === 'teacher' ? '<a href="teacher-concept-manage.html">Khái niệm</a><a href="teacher-sim-build.html">Mô phỏng</a><a href="teacher-exercise-build.html">Bài tập</a><a href="teacher-grading.html">Chấm bài</a>' : '';
  const adminLinks = user?.role === 'admin' ? '<a href="admin-user-management.html">Người dùng</a><a href="admin-config.html">Cấu hình</a>' : '';
  const guestLinks = user ? '' : `<a class="${page === 'home' ? 'active' : ''}" href="index.html">Trang chủ</a><a class="${page === 'about' ? 'active' : ''}" href="about.html">Giới thiệu</a><a class="${page === 'preview' ? 'active' : ''}" href="visitor-preview.html">Khám phá</a>`;
  target.innerHTML = normalizeText(`<header class="site-header"><div class="container header-inner"><a class="brand" href="${user ? dashboardForRole(user.role) : 'index.html'}"><span class="brand-mark">E</span><span>Econ<span>Play</span></span></a><nav class="main-nav" aria-label="Điều hướng chính">${guestLinks}${learningLinks}${teacherLinks}${adminLinks}</nav><div class="header-actions">${user ? `<a class="text-button dashboard-link" href="${dashboardForRole(user.role)}">Dashboard</a>${accountMenuMarkup(user)}` : '<a class="text-button" href="login.html">Đăng nhập</a><a class="button button-primary" href="register.html">Đăng ký <span>→</span></a>'}</div><button class="mobile-menu" id="mobile-menu" type="button" aria-label="Mở menu">☰</button></div></header>`);
  setupAccountMenu();
  document.querySelector('#logout-button')?.addEventListener('click', logout);
  document.querySelector('#mobile-menu')?.addEventListener('click', () => { document.querySelector('.main-nav').classList.toggle('open'); document.querySelector('.header-actions').classList.toggle('open'); });
}

function protectRolePage() {
  const requiredRole = document.body.dataset.roleOnly;
  if (!requiredRole) return;
  const user = getCurrentUser();
  if (!user) { window.location.href = 'login.html'; return; }
  if (user.role !== requiredRole) window.location.href = dashboardForRole(user.role);
}

function protectStudentPage() {
  if (!document.body.dataset.studentOnly) return;
  const user = getCurrentUser();
  if (!user) { window.location.href = 'login.html'; return; }
  if (user.role !== 'student' && user.role !== 'admin') window.location.href = dashboardForRole(user.role);
}

function protectAuthenticatedPage() {
  if (!document.body.dataset.authRequired) return;
  if (!getCurrentUser()) window.location.replace('login.html');
}

function renderFooter() {
  const target = document.querySelector('[data-component="footer"]');
  if (target) target.innerHTML = normalizeText('<footer class="site-footer"><div class="container footer-inner"><span class="footer-copy">© 2026 EconPlay · Học để hiểu sâu hơn.</span><div class="footer-links"><a href="about.html">Về EconPlay</a><a href="visitor-preview.html">Khám phá</a><a href="login.html">Đăng nhập</a></div></div></footer>');
}

function showError(form, field, message) { const input = form.elements[field]; input?.classList.add('invalid'); const error = form.querySelector(`[data-error-for="${field}"]`); if (error) error.textContent = message; }
function clearErrors(form) { form.querySelectorAll('.invalid').forEach(input => input.classList.remove('invalid')); form.querySelectorAll('.field-error').forEach(error => { error.textContent = ''; }); }

function setupLogin() {
  const form = document.querySelector('#login-form'); if (!form) return;
  form.addEventListener('submit', event => { event.preventDefault(); clearErrors(form); const email = form.email.value.trim(); const password = form.password.value; let valid = true; if (!email) { showError(form, 'email', 'Vui lòng nhập email.'); valid = false; } else if (!/^\S+@\S+\.\S+$/.test(email)) { showError(form, 'email', 'Email chưa đúng định dạng.'); valid = false; } if (!password) { showError(form, 'password', 'Vui lòng nhập mật khẩu.'); valid = false; } if (!valid) return; const user = login(email, password); const message = document.querySelector('#login-message'); if (user?.pendingApproval) { message.textContent = 'Yêu cầu giảng viên đang chờ Quản trị viên phê duyệt.'; message.className = 'form-message error'; return; } if (!user) { message.textContent = 'Email hoặc mật khẩu chưa chính xác, hoặc tài khoản đang bị khóa.'; message.className = 'form-message error'; return; } message.textContent = 'Đăng nhập thành công. Đang chuyển hướng…'; message.className = 'form-message success'; window.setTimeout(() => { window.location.href = dashboardForRole(user.role); }, 350); });
}

function setupRegister() {
  const form = document.querySelector('#register-form'); if (!form) return;
  form.addEventListener('submit', event => { event.preventDefault(); clearErrors(form); const name = form.name.value.trim(); const email = form.email.value.trim(); const password = form.password.value; const confirmPassword = form.confirmPassword.value; const role = form.elements.role.value; let valid = true; if (name.length < 2) { showError(form, 'name', 'Vui lòng nhập họ tên.'); valid = false; } if (!/^\S+@\S+\.\S+$/.test(email)) { showError(form, 'email', 'Email chưa đúng định dạng.'); valid = false; } if (password.length < 6) { showError(form, 'password', 'Mật khẩu cần ít nhất 6 ký tự.'); valid = false; } if (password !== confirmPassword) { showError(form, 'confirmPassword', 'Mật khẩu xác nhận chưa khớp.'); valid = false; } if (!['student','teacher'].includes(role)) { document.querySelector('#role-error').textContent = 'Chọn Sinh viên hoặc Giảng viên.'; valid = false; } if (!valid) return; const result = registerUser({ name, email, password, role }); const message = document.querySelector('#register-message'); if (result.error) { message.textContent = result.error; message.className = 'form-message error'; return; } if (result.pendingApproval) { message.textContent = 'Đã gửi yêu cầu Giảng viên. Bạn có thể đăng nhập sau khi Quản trị viên phê duyệt.'; message.className = 'form-message success'; form.reset(); document.querySelector('[data-role-card="student"]').click(); return; } message.textContent = 'Tạo tài khoản Sinh viên thành công. Đang chuyển đến đăng nhập…'; message.className = 'form-message success'; window.setTimeout(() => { window.location.href = 'login.html'; }, 600); });
}

function setupRoleCards() {
  const cards = document.querySelectorAll('[data-role-card]');
  if (!cards.length) return;
  const input = document.querySelector('#account-role');
  cards.forEach(card => card.addEventListener('click', () => {
    input.value = card.dataset.roleCard;
    cards.forEach(item => { const selected = item === card; item.classList.toggle('selected', selected); item.setAttribute('aria-pressed', String(selected)); });
    const note = document.querySelector('#role-selection-note');
    if (note) note.textContent = input.value === 'teacher' ? 'Yêu cầu giảng viên sẽ được gửi chờ Quản trị viên phê duyệt.' : 'Tài khoản Sinh viên được tạo ngay sau khi đăng ký.';
    const error = document.querySelector('#role-error'); if (error) error.textContent = '';
  }));
  cards[0].click();
}

function setupPreview() {
  const range = document.querySelector('#price-range'); if (!range) return;
  const demand = document.querySelector('#demand-value'); const supply = document.querySelector('#supply-value'); const price = document.querySelector('#price-value'); const status = document.querySelector('#balance-value'); const hint = document.querySelector('#preview-hint');
  const equilibrium = calculateEquilibrium({ a: 100, b: 2, c: 20, d: 2 });
  if (equilibrium.error) { hint.textContent = equilibrium.error; return; }
  const graph = { left: 58, right: 590, top: 22, bottom: 292, maxQ: 100, maxP: 40 };
  const x = quantity => graph.left + quantity / graph.maxQ * (graph.right - graph.left);
  const y = currentPrice => graph.bottom - currentPrice / graph.maxP * (graph.bottom - graph.top);
  const update = () => {
    const currentPrice = Number(range.value);
    const quantityDemanded = Math.max(0, 100 - 2 * currentPrice);
    const quantitySupplied = Math.max(0, 20 + 2 * currentPrice);
    const demandX = x(quantityDemanded); const supplyX = x(quantitySupplied); const priceY = y(currentPrice);
    price.textContent = String(currentPrice); demand.textContent = String(quantityDemanded); supply.textContent = String(quantitySupplied);
    const priceLine = document.querySelector('#preview-guide-y');
    priceLine.setAttribute('y1', priceY); priceLine.setAttribute('y2', priceY);
    document.querySelector('#preview-guide-x').setAttribute('x1', x(equilibrium.quantity));
    document.querySelector('#preview-guide-x').setAttribute('x2', x(equilibrium.quantity));
    document.querySelector('#preview-point').setAttribute('cx', x(equilibrium.quantity));
    document.querySelector('#preview-point').setAttribute('cy', y(equilibrium.price));
    const demandPoint = document.querySelector('#preview-demand-point');
    demandPoint.setAttribute('cx', demandX); demandPoint.setAttribute('cy', priceY);
    const supplyPoint = document.querySelector('#preview-supply-point');
    supplyPoint.setAttribute('cx', supplyX); supplyPoint.setAttribute('cy', priceY);
    const gap = document.querySelector('#preview-market-gap');
    gap.setAttribute('x1', demandX); gap.setAttribute('x2', supplyX); gap.setAttribute('y1', priceY); gap.setAttribute('y2', priceY);
    document.querySelector('#preview-equilibrium-price').textContent = equilibrium.price.toFixed(1);
    document.querySelector('#preview-equilibrium-quantity').textContent = equilibrium.quantity.toFixed(1);
    if (quantityDemanded > quantitySupplied) { status.textContent = 'Thiếu hụt'; status.className = 'metric-alert'; hint.textContent = `Ở giá ${currentPrice}, lượng cầu vượt lượng cung ${quantityDemanded - quantitySupplied} đơn vị.`; }
    else if (quantitySupplied > quantityDemanded) { status.textContent = 'Dư thừa'; status.className = 'metric-alert'; hint.textContent = `Ở giá ${currentPrice}, lượng cung vượt lượng cầu ${quantitySupplied - quantityDemanded} đơn vị.`; }
    else { status.textContent = 'Cân bằng'; status.className = 'metric-good'; hint.textContent = 'Ở mức giá này, lượng cầu bằng lượng cung.'; }
  };
  range.addEventListener('input', update);
  document.querySelector('#preview-reset')?.addEventListener('click', () => { range.value = '20'; update(); });
  update();
}

protectStudentPage();
protectRolePage();
protectAuthenticatedPage();
renderHeader(); renderFooter(); setupLogin(); setupRegister(); setupPreview();
document.addEventListener('econplay:user-updated', renderHeader);
setupTextNormalization();
setupRoleCards(); setupProfilePage();
setupGraph();
setupSimulation();
setupExercise();
renderResults();
setupTeacher();
setupAdmin();
setupStudentDashboard();
setupLearning();
