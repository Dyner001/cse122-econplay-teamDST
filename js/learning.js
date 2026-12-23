import { getData, normalizeData, normalizeText, saveData } from './storage.js';
import { calculateMarket } from './learning-calculations.js';
import { simulationMarkup, setupLessonSimulation } from './lesson-simulations.js';

const courses = [
  { id: 'microeconomics', title: 'Kinh tế vi mô', category: 'MICROECONOMICS', description: 'Tìm hiểu cách người tiêu dùng, doanh nghiệp và thị trường lựa chọn khi nguồn lực có giới hạn.', image: 'https://images.unsplash.com/photo-1724908097678-1cb50ee5e352?auto=format&fit=crop&w=900&q=76', imageAlt: 'Nông sản tại một khu chợ', chapterCount: 10, availableChapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], objectives: ['Giải thích lựa chọn và hành vi của người tiêu dùng, doanh nghiệp', 'Phân tích cung cầu, chính sách giá và các cấu trúc thị trường', 'Vận dụng mô hình vào tình huống thực tế tại Việt Nam'] },
  { id: 'macroeconomics', title: 'Kinh tế vĩ mô', category: 'MACROECONOMICS', description: 'Khám phá sản lượng, giá cả, việc làm và các chính sách tác động đến toàn bộ nền kinh tế.', image: 'https://images.unsplash.com/photo-1770710195407-b31627609c0b?auto=format&fit=crop&w=900&q=76', imageAlt: 'Cảng container trong hoạt động thương mại quốc tế', chapterCount: 10, availableChapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], objectives: ['Đọc hiểu các chỉ tiêu kinh tế vĩ mô: GDP, CPI, thất nghiệp', 'Phân tích chính sách tài khóa và tiền tệ trong mô hình AD–AS', 'Kết nối tăng trưởng, lạm phát và thương mại với đời sống'] }
];
let lessons = [];
let curriculum = [];

async function loadCurriculum() {
  try {
    const [curriculumResponse, lessonsResponse] = await Promise.all([
      fetch('./data/curriculum.json'),
      fetch('./data/lessons.json')
    ]);
    if (!curriculumResponse.ok || !lessonsResponse.ok) throw new Error('learning data unavailable');
    [curriculum, lessons] = await Promise.all([curriculumResponse.json(), lessonsResponse.json()]);
    curriculum = normalizeData(curriculum);
    lessons = normalizeData(lessons);
  } catch (error) {
    curriculum = [];
    lessons = [];
    console.error('Không tải được giáo trình EconPlay.', error);
  }
}

function currentUserId() { try { return JSON.parse(localStorage.getItem('econplay_currentUser'))?.id ?? null; } catch { return null; } }
function progress() { return getData('lessonProgress', []).filter(item => item.userId === currentUserId()); }
function saveLessonProgress(lessonId, state, extra = {}) { const list = getData('lessonProgress', []); const entry = { userId: currentUserId(), lessonId, state, updatedAt: new Date().toISOString(), ...extra }; const index = list.findIndex(item => item.userId === entry.userId && item.lessonId === lessonId); if (index < 0) list.push(entry); else list[index] = { ...list[index], ...entry }; saveData('lessonProgress', list); }
function escape(value) { return normalizeText(String(value ?? '')).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function chapterOf(lesson) { return (curriculum.find(item => item.courseId === lesson.courseId)?.chapters || []).find(chapter => chapter.id === lesson.chapterId); }
function chapterLessons(lesson) { return (curriculum.find(item => item.courseId === lesson.courseId)?.chapters || []).find(chapter => chapter.id === lesson.chapterId)?.lessons || lessons.filter(item => item.chapterId === lesson.chapterId); }
function checkList(lesson) { return Array.isArray(lesson.knowledgeChecks) && lesson.knowledgeChecks.length ? lesson.knowledgeChecks : (lesson.knowledgeCheck ? [lesson.knowledgeCheck] : []); }

export function renderCourses() {
  const target = document.querySelector('#course-list');
  if (!target) return;
  const all = progress();
  target.innerHTML = courses.map(course => {
    const courseChapters = curriculum.find(item => item.courseId === course.id)?.chapters || [];
    const courseLessons = lessons.filter(item => item.courseId === course.id);
    const done = courseLessons.filter(lesson => all.some(item => item.lessonId === lesson.id && item.state === 'completed')).length;
    const percent = courseLessons.length ? Math.round(done / courseLessons.length * 100) : 0;
    return `<article class="course-card"><img class="course-card-image" src="${course.image}" alt="${escape(course.imageAlt)}" width="900" height="560" loading="lazy"><p class="eyebrow">${escape(course.category)}</p><h2>${escape(course.title)}</h2><p>${escape(course.description)}</p><div class="course-meta"><span>${courseChapters.length || course.chapterCount} chương</span><span>${courseLessons.length} bài học</span></div>${courseLessons.length ? `<div class="course-progress"><span>Tiến độ bài học</span><strong>${percent}%</strong><div class="bar-track"><i style="width:${percent}%"></i></div></div>` : ''}<a class="button button-primary" href="student-course.html?id=${course.id}">Xem giáo trình →</a></article>`;
  }).join('');
}

export function renderCourseDetail() {
  const target = document.querySelector('#course-detail');
  if (!target) return;
  const id = new URLSearchParams(location.search).get('id') || 'microeconomics';
  const course = courses.find(item => item.id === id);
  if (!course) { target.innerHTML = '<p class="empty-state">Không tìm thấy khóa học.</p>'; return; }
  const chapters = curriculum.find(item => item.courseId === id)?.chapters || [];
  const list = progress();
  const courseLessons = lessons.filter(item => item.courseId === id);
  const completed = courseLessons.filter(lesson => list.some(item => item.lessonId === lesson.id && item.state === 'completed')).length;
  const recent = courseLessons.filter(lesson => list.some(item => item.lessonId === lesson.id && item.state === 'in-progress')).at(-1);
  const firstOpenId = recent?.chapterId || chapters[0]?.id;
  target.innerHTML = `<p class="eyebrow">${escape(course.category)}</p><h1 class="workspace-title">${escape(course.title)}</h1><p class="workspace-intro">${escape(course.description)}</p><section class="workspace-panel"><h2>Mục tiêu khóa học</h2><ul>${course.objectives.map(item => `<li>${escape(item)}</li>`).join('')}</ul><div class="progress-track"><span style="width:${courseLessons.length ? Math.round(completed / courseLessons.length * 100) : 0}%"></span></div><p>${completed}/${courseLessons.length} bài học hoàn thành · ${chapters.length} chương · ${courseLessons.length} bài</p>${recent ? `<p><a class="text-link" href="student-lesson.html?id=${recent.id}">Tiếp tục: ${escape(recent.title)} →</a></p>` : ''}</section><section class="section-heading curriculum-heading"><p class="eyebrow">Giáo trình</p><h2>Chương trình học</h2></section>${chapters.map(item => {
    const items = lessons.filter(lesson => lesson.courseId === id && lesson.chapterId === item.id);
    const hasLessons = items.length > 0;
    const hasActivity = items.some(lesson => list.some(entry => entry.lessonId === lesson.id));
    const open = hasActivity || item.id === firstOpenId;
    return `<details class="chapter-accordion" ${open ? 'open' : ''}><summary><span>Chương ${item.number}</span><strong>${escape(item.title)}</strong><small>${hasLessons ? `${items.length} bài học` : 'Nội dung đang được phát triển'}</small></summary><p>${escape(item.description)}</p>${hasLessons ? `<ol class="lesson-list">${items.map((lesson, i) => { const state = list.find(progressItem => progressItem.lessonId === lesson.id)?.state || 'not-started'; return `<li><a href="student-lesson.html?id=${lesson.id}"><span class="lesson-number">${item.number}.${i + 1}</span><span><strong>${escape(lesson.title)}</strong><small>${lesson.estimatedMinutes} phút · ${escape(lesson.difficulty || 'Cơ bản')} · ${state === 'completed' ? 'Hoàn thành' : state === 'in-progress' ? 'Đang học' : 'Chưa bắt đầu'}</small></span><b>→</b></a></li>`; }).join('')}</ol>` : '<p class="chapter-coming">Bài học chi tiết chưa được thêm vào chương này.</p>'}</details>`;
  }).join('')}`;
}

function sourceMarkup(lesson) {
  const source = lesson.source;
  if (!source) return '';
  const parts = [];
  if (source.textbook) parts.push(source.textbook);
  if (source.section) parts.push(`Mục: ${source.section}`);
  if (source.printPages) parts.push(`trang in ${source.printPages}`);
  if (source.pdfPages) parts.push(`PDF ${source.pdfPages}`);
  return `<section id="source" class="lesson-source"><h2>Nguồn tham khảo</h2><p>${escape(parts.join(' · '))}</p>${source.note ? `<p class="source-note">${escape(source.note)}</p>` : ''}</section>`;
}

function chapterVideoMarkup(chapter) {
  const video = chapter.video;
  const title = video.title || `Video mở đầu chương ${chapter.number}`;
  const meta = [`Chương ${chapter.number}`, video.durationSeconds ? `${video.durationSeconds} giây` : ''].filter(Boolean).join(' · ');
  return `<section id="chapter-video" class="lesson-video"><p class="lesson-video-label">Video mở đầu · ${escape(meta)}</p><h2>${escape(title)}</h2><div class="video-frame lesson-video-frame"><video controls playsinline preload="metadata"${video.poster ? ` poster="${escape(video.poster)}"` : ''} aria-label="${escape(title)}"><source src="${escape(video.src)}" type="video/mp4">Trình duyệt của bạn không hỗ trợ phát video. <a href="${escape(video.src)}">Tải video MP4 để xem trực tiếp.</a></video></div>${video.description ? `<p class="lesson-video-desc">${escape(video.description)}</p>` : ''}</section>`;
}

function renderLesson() {
  const content = document.querySelector('#lesson-content');
  if (!content) return;
  const id = new URLSearchParams(location.search).get('id') || lessons[0]?.id;
  const lesson = lessons.find(item => item.id === id);
  if (!lesson) { content.innerHTML = '<p class="empty-state">Không tìm thấy bài học.</p>'; return; }
  const chapter = chapterOf(lesson) || { number: '', title: lesson.chapterId, lessons: [] };
  const siblings = chapterLessons(lesson);
  const index = Math.max(0, siblings.indexOf(lesson));
  const previousEntry = progress().find(item => item.lessonId === id);
  if (previousEntry?.state !== 'completed') saveLessonProgress(id, 'in-progress', { startedAt: previousEntry?.startedAt || new Date().toISOString() });
  document.title = `${lesson.title} | EconPlay`;
  const objectives = lesson.learningObjectives || [];
  const formulas = lesson.formulas || [];
  const examples = lesson.examples || [];
  const checks = checkList(lesson);
  const exercises = lesson.exercises || [];
  const sections = lesson.sections || [];
  document.querySelector('#lesson-sidebar-content').innerHTML = `<p class="eyebrow"><a class="text-link" href="student-course.html?id=${lesson.courseId}">← ${escape(lesson.courseId === 'microeconomics' ? 'Kinh tế vi mô' : 'Kinh tế vĩ mô')}</a></p><h2>Chương ${chapter.number}: ${escape(chapter.title)}</h2><ol>${siblings.map((item, i) => `<li class="${item.id === id ? 'current' : ''}"><a href="student-lesson.html?id=${item.id}">${i + 1}. ${escape(item.title)}</a></li>`).join('')}</ol>`;

  const introVideo = chapter.video?.src && (index === 0 || chapter.video.placement === 'all-lessons') ? chapterVideoMarkup(chapter) : '';
  const tocItems = [];
  if (introVideo) tocItems.push(['chapter-video', 'Video mở đầu']);
  tocItems.push(['objectives', 'Mục tiêu']);
  if (lesson.scenario) tocItems.push(['scenario', 'Tình huống']);
  if (sections.length) tocItems.push(['concept', 'Khái niệm']);
  if (formulas.length) tocItems.push(['formula', 'Công thức']);
  if (examples.length) tocItems.push(['example', 'Ví dụ']);
  if (lesson.simulation) tocItems.push(['lesson-simulation', 'Mô phỏng']);
  if (checks.length) tocItems.push(['check', 'Kiểm tra']);
  if (exercises.length) tocItems.push(['exercise', 'Bài tập']);
  if (lesson.summary?.length) tocItems.push(['summary', 'Tóm tắt']);
  if (lesson.source) tocItems.push(['source', 'Nguồn']);

  content.innerHTML = `<p class="eyebrow">Chương ${chapter.number} · Bài ${index + 1}/${siblings.length} · ${lesson.estimatedMinutes} phút · ${escape(lesson.difficulty || 'Cơ bản')}</p><h1 class="workspace-title">${escape(lesson.title)}</h1><p class="workspace-intro">${escape(lesson.description)}</p>
${introVideo}
<section id="objectives"><h2>Mục tiêu học tập</h2><ul>${objectives.map(item => `<li>${escape(item)}</li>`).join('')}</ul><p class="prerequisite"><strong>Tiên quyết:</strong> ${escape(lesson.prerequisites || 'Không bắt buộc.')}</p></section>
${lesson.scenario ? `<section id="scenario"><h2>Tình huống mở đầu</h2><blockquote class="lesson-scenario">${escape(lesson.scenario)}</blockquote></section>` : ''}
${sections.length ? `<section id="concept"><h2>Bản chất và khái niệm</h2>${sections.map(section => `<article class="lesson-section-block"><h3>${escape(section.heading)}</h3><p>${escape(section.explanation)}</p>${section.keyPoints?.length ? `<ul class="lesson-keypoints">${section.keyPoints.map(point => `<li>${escape(point)}</li>`).join('')}</ul>` : ''}</article>`).join('')}</section>` : ''}
${formulas.length ? `<section id="formula"><h2>Công thức</h2>${formulas.map(formula => `<div class="lesson-formula-card"><p class="formula-name">${escape(formula.name)}</p><div class="lesson-formula">${escape(formula.expression)}</div>${formula.variables?.length ? `<ul class="formula-variables">${formula.variables.map(variable => `<li><strong>${escape(variable.symbol)}</strong>: ${escape(variable.meaning)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
${examples.length ? `<section id="example"><h2>Ví dụ gần gũi</h2>${examples.map((example, i) => `<article class="lesson-example"><h3>Ví dụ ${i + 1}: ${escape(example.title)}</h3><p><strong>Tình huống:</strong> ${escape(example.context)}</p><p><strong>Tính toán:</strong> ${escape(example.calculation)}</p><p><strong>Diễn giải:</strong> ${escape(example.interpretation)}</p></article>`).join('')}</section>` : ''}
${lesson.simulation ? simulationMarkup(lesson.simulation) : ''}
${checks.length ? `<section id="check"><h2>Câu hỏi kiểm tra</h2>${checks.map((check, checkIndex) => `<article class="lesson-check" data-check-index="${checkIndex}"><p class="lesson-check-question"><strong>Câu ${checkIndex + 1}.</strong> ${escape(check.question)}</p><div class="lesson-quiz">${(check.options || []).map((option, optionIndex) => `<label><input type="radio" name="lesson-answer-${checkIndex}" value="${optionIndex}"> ${escape(option)}</label>`).join('')}</div><button class="button button-primary" type="button" data-check-submit="${checkIndex}">Kiểm tra</button><p class="lesson-quiz-feedback" data-check-feedback="${checkIndex}" aria-live="polite"></p></article>`).join('')}</section>` : ''}
${exercises.length ? `<section id="exercise"><h2>Bài tập vận dụng</h2>${exercises.map((exercise, i) => `<article class="lesson-exercise"><h3>Bài ${i + 1}</h3><p>${escape(exercise.question)}</p><details><summary>Xem lời giải</summary><p><strong>Đáp án:</strong> ${escape(exercise.answer)}</p>${exercise.steps?.length ? `<ol>${exercise.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>` : ''}</details></article>`).join('')}</section>` : ''}
${lesson.summary?.length ? `<section id="summary"><h2>Tóm tắt</h2><ul>${lesson.summary.map(item => `<li>${escape(item)}</li>`).join('')}</ul></section>` : ''}
${sourceMarkup(lesson)}
<div class="lesson-navigation">${lesson.previousLessonId ? `<a class="button button-ghost" href="student-lesson.html?id=${lesson.previousLessonId}">← Bài trước</a>` : '<span></span>'}<button class="button button-primary" id="complete-lesson" type="button">${previousEntry?.state === 'completed' ? 'Đã hoàn thành ✓' : 'Đánh dấu hoàn thành'}</button>${lesson.nextLessonId ? `<a class="button button-ghost" href="student-lesson.html?id=${lesson.nextLessonId}">Bài tiếp →</a>` : `<a class="button button-ghost" href="student-course.html?id=${lesson.courseId}">Về khóa học</a>`}</div>`;
  document.querySelector('#lesson-toc-links').innerHTML = tocItems.map(([anchor, label]) => `<a href="#${anchor}">${label}</a>`).join('');
  setupLessonInteractions(lesson, checks, previousEntry);
}

function setupLessonInteractions(lesson, checks, previousEntry) {
  if (lesson.simulation) setupLessonSimulation(lesson.simulation);
  const sessionStarted = Date.now();
  const checkResults = new Map();
  const persistScore = () => {
    if (!checkResults.size) return;
    const correct = [...checkResults.values()].filter(Boolean).length;
    const prior = getData('lessonProgress', []).find(item => item.userId === currentUserId() && item.lessonId === lesson.id) || {};
    saveLessonProgress(lesson.id, prior.state || 'in-progress', { lastScore: Math.round(correct / checks.length * 100), lastStudiedAt: new Date().toISOString() });
  };
  document.querySelectorAll('[data-check-submit]').forEach(button => button.addEventListener('click', () => {
    const checkIndex = Number(button.dataset.checkSubmit);
    const check = checks[checkIndex];
    const selected = document.querySelector(`input[name="lesson-answer-${checkIndex}"]:checked`);
    const feedback = document.querySelector(`[data-check-feedback="${checkIndex}"]`);
    if (!selected) { feedback.textContent = 'Hãy chọn một đáp án.'; feedback.className = 'lesson-quiz-feedback'; return; }
    const correct = Number(selected.value) === check.answerIndex;
    checkResults.set(checkIndex, correct);
    feedback.textContent = correct ? `Chính xác. ${check.explanation || ''}` : `Chưa đúng. Đáp án phù hợp: "${check.options[check.answerIndex]}". ${check.explanation || ''}`;
    feedback.className = `lesson-quiz-feedback ${correct ? 'feedback-correct' : 'feedback-error'}`;
    persistScore();
  }));
  document.querySelector('#complete-lesson').addEventListener('click', () => {
    const entry = getData('lessonProgress', []).find(item => item.userId === currentUserId() && item.lessonId === lesson.id);
    const elapsed = Math.max(0, Math.floor((Date.now() - sessionStarted) / 1000));
    const now = new Date().toISOString();
    saveLessonProgress(lesson.id, 'completed', { completedAt: entry?.completedAt || now, lastStudiedAt: now, timeSpentSeconds: (entry?.timeSpentSeconds || 0) + elapsed });
    document.querySelector('#complete-lesson').textContent = 'Đã hoàn thành ✓';
  });
}

export async function setupLearning() {
  if (!document.querySelector('#course-list,#course-detail,#lesson-content')) return;
  await loadCurriculum();
  if (document.querySelector('#course-list')) renderCourses();
  if (document.querySelector('#course-detail')) renderCourseDetail();
  if (document.querySelector('#lesson-content')) renderLesson();
}

export { calculateMarket };
