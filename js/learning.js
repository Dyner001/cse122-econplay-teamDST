import { getData, normalizeData, normalizeText, saveData } from './storage.js';
import { calculateMarket } from './learning-calculations.js';
import { simulationMarkup, setupLessonSimulation } from './lesson-simulations.js';

const courses = [
  { id: 'microeconomics', title: 'Kinh tế vi mô', category: 'MICROECONOMICS', description: 'Tìm hiểu cách người tiêu dùng, doanh nghiệp và thị trường lựa chọn khi nguồn lực có giới hạn.', image: 'https://images.unsplash.com/photo-1724908097678-1cb50ee5e352?auto=format&fit=crop&w=900&q=76', imageAlt: 'Nông sản tại một khu chợ', chapterCount: 10, availableChapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], objectives: ['Giải thích lựa chọn và hành vi của người tiêu dùng, doanh nghiệp', 'Phân tích cung cầu, chính sách giá và các cấu trúc thị trường', 'Vận dụng mô hình vào tình huống thực tế tại Việt Nam'] },
  { id: 'macroeconomics', title: 'Kinh tế vĩ mô', category: 'MACROECONOMICS', description: 'Khám phá sản lượng, giá cả, việc làm và các chính sách tác động đến toàn bộ nền kinh tế.', image: 'https://images.unsplash.com/photo-1770710195407-b31627609c0b?auto=format&fit=crop&w=900&q=76', imageAlt: 'Cảng container trong hoạt động thương mại quốc tế', chapterCount: 10, availableChapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], objectives: ['Đọc hiểu các chỉ tiêu kinh tế vĩ mô: GDP, CPI, thất nghiệp', 'Phân tích chính sách tài khóa và tiền tệ trong mô hình AD–AS', 'Kết nối tăng trưởng, lạm phát và thương mại với đời sống'] }
];
let lessons = [];
let curriculum = [];
let activeChapterLessons = [];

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
function progressEntry(lessonId) { return progress().find(item => item.lessonId === lessonId); }
function isCompleted(lessonId) { return progressEntry(lessonId)?.state === 'completed'; }
function saveLessonProgress(lessonId, state, extra = {}) { const list = getData('lessonProgress', []); const entry = { userId: currentUserId(), lessonId, state, updatedAt: new Date().toISOString(), ...extra }; const index = list.findIndex(item => item.userId === entry.userId && item.lessonId === lessonId); if (index < 0) list.push(entry); else list[index] = { ...list[index], ...entry }; saveData('lessonProgress', list); }
function escape(value) { return normalizeText(String(value ?? '')).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function chapterOf(lesson) { return (curriculum.find(item => item.courseId === lesson.courseId)?.chapters || []).find(chapter => chapter.id === lesson.chapterId); }
function courseTitle(courseId) { return courses.find(course => course.id === courseId)?.title || (courseId === 'microeconomics' ? 'Kinh tế vi mô' : 'Kinh tế vĩ mô'); }
function checkList(lesson) { return Array.isArray(lesson.knowledgeChecks) && lesson.knowledgeChecks.length ? lesson.knowledgeChecks : (lesson.knowledgeCheck ? [lesson.knowledgeCheck] : []); }
function chapterHref(courseId, chapterId, anchor = '') { return `student-chapter.html?course=${encodeURIComponent(courseId)}&chapter=${encodeURIComponent(chapterId)}${anchor ? `#${encodeURIComponent(anchor)}` : ''}`; }

function findChapter(chapterId, courseId) {
  const courseList = courseId ? curriculum.filter(item => item.courseId === courseId) : curriculum;
  for (const course of courseList) {
    const chapter = (course.chapters || []).find(item => item.id === chapterId);
    if (chapter) return { courseId: course.courseId, chapter };
  }
  return null;
}

function chapterLessonsOf(courseId, chapter) {
  const fromLessons = lessons.filter(item => item.courseId === courseId && item.chapterId === chapter.id);
  const orderedIds = Array.isArray(chapter.lessons) ? chapter.lessons.map(item => (typeof item === 'string' ? item : item?.id)).filter(Boolean) : [];
  return orderedIds.length ? orderedIds.map(id => fromLessons.find(lesson => lesson.id === id)).filter(Boolean) : fromLessons;
}

function chapterStats(chapterLessons) {
  const entries = progress();
  const total = chapterLessons.length;
  const done = chapterLessons.filter(lesson => entries.some(entry => entry.lessonId === lesson.id && entry.state === 'completed')).length;
  return { total, done, percent: total ? Math.round(done / total * 100) : 0 };
}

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
  target.innerHTML = `<p class="eyebrow">${escape(course.category)}</p><h1 class="workspace-title">${escape(course.title)}</h1><p class="workspace-intro">${escape(course.description)}</p><section class="workspace-panel"><h2>Mục tiêu khóa học</h2><ul>${course.objectives.map(item => `<li>${escape(item)}</li>`).join('')}</ul><div class="progress-track"><span style="width:${courseLessons.length ? Math.round(completed / courseLessons.length * 100) : 0}%"></span></div><p>${completed}/${courseLessons.length} bài học hoàn thành · ${chapters.length} chương · ${courseLessons.length} bài</p>${recent ? `<p><a class="text-link" href="${chapterHref(id, recent.chapterId, recent.id)}" data-resume-lesson="${escape(recent.id)}">Tiếp tục: ${escape(recent.title)} →</a></p>` : ''}</section><section class="section-heading curriculum-heading"><p class="eyebrow">Giáo trình</p><h2>Chương trình học</h2></section>${chapters.map(item => {
    const items = lessons.filter(lesson => lesson.courseId === id && lesson.chapterId === item.id);
    const hasLessons = items.length > 0;
    const hasActivity = items.some(lesson => list.some(entry => entry.lessonId === lesson.id));
    const open = hasActivity || item.id === firstOpenId;
    const minutes = items.reduce((sum, lesson) => sum + (Number(lesson.estimatedMinutes) || 0), 0);
    const href = chapterHref(id, item.id);
    return `<details class="chapter-accordion" ${open ? 'open' : ''} data-chapter-id="${escape(item.id)}"><summary><span>Chương ${item.number}</span><strong>${escape(item.title)}</strong><small>${hasLessons ? `${items.length} bài học · ${minutes} phút` : 'Nội dung đang được phát triển'}</small><a class="button button-primary chapter-study-button" href="${href}" data-chapter-open="${escape(item.id)}">Học chương</a></summary><p>${escape(item.description)}</p>${hasLessons ? `<ol class="lesson-list">${items.map((lesson, i) => { const state = list.find(progressItem => progressItem.lessonId === lesson.id)?.state || 'not-started'; return `<li><a href="${href}#${encodeURIComponent(lesson.id)}"><span class="lesson-number">${item.number}.${i + 1}</span><span><strong>${escape(lesson.title)}</strong><small>${lesson.estimatedMinutes} phút · ${escape(lesson.difficulty || 'Cơ bản')} · ${state === 'completed' ? 'Hoàn thành' : state === 'in-progress' ? 'Đang học' : 'Chưa bắt đầu'}</small></span><b>→</b></a></li>`; }).join('')}</ol>` : `<p class="chapter-coming">Bài học chi tiết chưa được thêm vào chương này.</p><p><a class="text-link" href="${href}">Mở trang chương →</a></p>`}</details>`;
  }).join('')}`;
}

function renderDashboardProgress() {
  const target = document.querySelector('#student-course-progress-body');
  if (!target) return;
  const list = progress();
  target.innerHTML = courses.map(course => {
    const courseLessons = lessons.filter(item => item.courseId === course.id);
    const done = courseLessons.filter(lesson => list.some(entry => entry.lessonId === lesson.id && entry.state === 'completed')).length;
    const percent = courseLessons.length ? Math.round(done / courseLessons.length * 100) : 0;
    const recent = courseLessons.filter(lesson => list.some(entry => entry.lessonId === lesson.id && entry.state === 'in-progress')).at(-1);
    const chapters = curriculum.find(item => item.courseId === course.id)?.chapters || [];
    const chapterId = recent?.chapterId || chapters[0]?.id;
    const href = chapterId ? chapterHref(course.id, chapterId, recent?.id || '') : `student-course.html?id=${course.id}`;
    const continuing = recent && !isCompleted(recent.id);
    return `<article class="dashboard-course-progress" data-course-progress="${escape(course.id)}" data-completed="${done}" data-total="${courseLessons.length}"><div class="dashboard-course-progress-head"><strong>${escape(course.title)}</strong><span>${done}/${courseLessons.length} bài học · ${percent}%</span></div><div class="bar-track"><i style="width:${percent}%"></i></div><a class="text-link" href="${href}">${continuing ? `Tiếp tục: ${escape(recent.title)} →` : 'Mở giáo trình chương đầu tiên →'}</a></article>`;
  }).join('');
}

function sourceMarkup(lesson) {
  const source = lesson.source;
  if (!source) return '';
  const parts = [];
  if (source.textbook) parts.push(source.textbook);
  if (source.section) parts.push(`Mục: ${source.section}`);
  if (source.printPages) parts.push(`trang in ${source.printPages}`);
  if (source.pdfPages) parts.push(`PDF ${source.pdfPages}`);
  return `<section id="${escape(lesson.id)}-source" class="lesson-source"><h3>Nguồn tham khảo</h3><p>${escape(parts.join(' · '))}</p>${source.note ? `<p class="source-note">${escape(source.note)}</p>` : ''}</section>`;
}

function chapterVideoMarkup(chapter) {
  const video = chapter.video;
  const title = video.title || `Video mở đầu chương ${chapter.number}`;
  const meta = [`Chương ${chapter.number}`, video.durationSeconds ? `${video.durationSeconds} giây` : ''].filter(Boolean).join(' · ');
  return `<section id="chapter-video" class="lesson-video chapter-video"><p class="lesson-video-label">Video mở đầu · ${escape(meta)}</p><h2>${escape(title)}</h2><div class="video-frame lesson-video-frame"><video controls playsinline preload="metadata"${video.poster ? ` poster="${escape(video.poster)}"` : ''} aria-label="${escape(title)}"><source src="${escape(video.src)}" type="video/mp4">Trình duyệt của bạn không hỗ trợ phát video. <a href="${escape(video.src)}">Tải video MP4 để xem trực tiếp.</a></video></div>${video.description ? `<p class="lesson-video-desc">${escape(video.description)}</p>` : ''}</section>`;
}

const MICRO_CH2_VIDEO = { src: 'video/cung-cau-20s.mp4', poster: 'video/poster.webp' };

function embeddedVideoMarkup(video) {
  return `<section id="chapter-video" class="chapter-video chapter-video-minimal"><div class="video-frame"><video controls playsinline preload="metadata"${video.poster ? ` poster="${escape(video.poster)}"` : ''} aria-label="Video minh họa"><source src="${escape(video.src)}" type="video/mp4"></video></div></section>`;
}

function lessonPartMarkup(lesson, index, chapter, total) {
  const objectives = lesson.learningObjectives || [];
  const formulas = lesson.formulas || [];
  const examples = lesson.examples || [];
  const checks = checkList(lesson);
  const exercises = lesson.exercises || [];
  const sections = lesson.sections || [];
  const parts = [];
  parts.push(`<header class="chapter-lesson-head"><p class="eyebrow">Phần ${index + 1}/${total} · Bài ${chapter.number}.${index + 1} · ${lesson.estimatedMinutes} phút · ${escape(lesson.difficulty || 'Cơ bản')}</p><h2>${escape(lesson.title)}</h2><p class="chapter-lesson-desc">${escape(lesson.description)}</p></header>`);
  parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-objectives"><h3>Mục tiêu học tập</h3><ul class="lesson-objectives-list">${objectives.map(item => `<li>${escape(item)}</li>`).join('')}</ul><p class="prerequisite"><strong>Tiên quyết:</strong> ${escape(lesson.prerequisites || 'Không bắt buộc.')}</p></section>`);
  if (lesson.scenario) parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-scenario"><h3>Tình huống mở đầu</h3><blockquote class="lesson-scenario">${escape(lesson.scenario)}</blockquote></section>`);
  if (sections.length) parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-concept"><h3>Bản chất và khái niệm</h3>${sections.map(section => `<article class="lesson-section-block"><h4>${escape(section.heading)}</h4><p>${escape(section.explanation)}</p>${section.keyPoints?.length ? `<ul class="lesson-keypoints">${section.keyPoints.map(point => `<li>${escape(point)}</li>`).join('')}</ul>` : ''}</article>`).join('')}</section>`);
  if (formulas.length) parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-formula"><h3>Công thức</h3>${formulas.map(formula => `<div class="lesson-formula-card"><p class="formula-name">${escape(formula.name)}</p><div class="lesson-formula">${escape(formula.expression)}</div>${formula.variables?.length ? `<ul class="formula-variables">${formula.variables.map(variable => `<li><strong>${escape(variable.symbol)}</strong>: ${escape(variable.meaning)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>`);
  if (examples.length) parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-example"><h3>Ví dụ gần gũi</h3>${examples.map((example, i) => `<article class="lesson-example"><h4>Ví dụ ${i + 1}: ${escape(example.title)}</h4><p><strong>Tình huống:</strong> ${escape(example.context)}</p><p><strong>Tính toán:</strong> ${escape(example.calculation)}</p><p><strong>Diễn giải:</strong> ${escape(example.interpretation)}</p></article>`).join('')}</section>`);
  if (lesson.simulation) parts.push(simulationMarkup(lesson.simulation, { anchorId: `sim-${lesson.id}`, prefix: `sim-${lesson.id}` }));
  if (checks.length) parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-check"><h3>Câu hỏi kiểm tra</h3>${checks.map((check, checkIndex) => `<article class="lesson-check" data-check-index="${checkIndex}"><p class="lesson-check-question"><strong>Câu ${checkIndex + 1}.</strong> ${escape(check.question)}</p><div class="lesson-quiz">${(check.options || []).map((option, optionIndex) => { const optionId = `answer-${lesson.id}-${checkIndex}-${optionIndex}`; return `<label for="${escape(optionId)}"><input id="${escape(optionId)}" type="radio" name="lesson-answer-${escape(lesson.id)}-${checkIndex}" value="${optionIndex}"> <span>${escape(option)}</span></label>`; }).join('')}</div><button class="button button-primary" type="button" data-check-submit="${checkIndex}">Kiểm tra</button><p class="lesson-quiz-feedback" id="feedback-${escape(lesson.id)}-${checkIndex}" data-check-feedback="${checkIndex}" aria-live="polite"></p></article>`).join('')}</section>`);
  if (exercises.length) parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-exercise"><h3>Bài tập vận dụng</h3>${exercises.map((exercise, i) => `<article class="lesson-exercise"><h4>Bài ${i + 1}</h4><p>${escape(exercise.question)}</p><details id="exercise-${escape(lesson.id)}-${i}"><summary>Xem lời giải</summary><div class="lesson-exercise-solution"><p><strong>Đáp án:</strong> ${escape(exercise.answer)}</p>${exercise.steps?.length ? `<ol>${exercise.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>` : ''}</div></details></article>`).join('')}</section>`);
  if (lesson.summary?.length) parts.push(`<section class="lesson-part" id="${escape(lesson.id)}-summary"><h3>Tóm tắt</h3><ul class="lesson-summary-list">${lesson.summary.map(item => `<li>${escape(item)}</li>`).join('')}</ul></section>`);
  const source = sourceMarkup(lesson);
  if (source) parts.push(source);
  const completed = isCompleted(lesson.id);
  parts.push(`<div class="lesson-complete-row"><p class="lesson-complete-state">${completed ? 'Đã hoàn thành phần này.' : 'Hoàn thành phần này để tiến độ chương được cập nhật.'}</p><button class="button button-primary lesson-complete-btn" type="button" data-lesson-complete="${escape(lesson.id)}" ${completed ? 'disabled' : ''}>${completed ? 'Đã hoàn thành ✓' : 'Đánh dấu hoàn thành'}</button></div>`);
  return `<section class="chapter-lesson${completed ? ' is-completed' : ''}" id="${escape(lesson.id)}" data-lesson-id="${escape(lesson.id)}" data-lesson-index="${index}">${parts.join('\n')}</section>`;
}

function chapterSummaryMarkup(chapter, courseId, chapterLessons, { prev, next }) {
  const stats = chapterStats(chapterLessons);
  const allDone = stats.total > 0 && stats.done === stats.total;
  const formulas = chapterLessons.flatMap(lesson => (lesson.formulas || []).map(formula => ({ ...formula, lessonTitle: lesson.title })));
  const terms = [];
  const seen = new Set();
  chapterLessons.forEach((lesson, lessonIndex) => {
    [...(lesson.formulas || []).map(formula => formula.name), ...(lesson.sections || []).map(section => section.heading)].forEach(text => {
      const key = String(text || '').trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      terms.push({ text, lessonNumber: lessonIndex + 1 });
    });
  });
  const review = chapterLessons.map(lesson => ({ lesson, questions: checkList(lesson).map(check => check.question) })).filter(item => item.questions.length);
  return `<section class="chapter-summary" id="chapter-summary" aria-labelledby="chapter-summary-title">
  <p class="eyebrow">Cuối chương</p>
  <h2 id="chapter-summary-title">Tổng kết chương ${chapter.number}</h2>
  <p class="chapter-summary-intro">${escape(chapter.title)}</p>
  <div class="chapter-summary-block" id="chapter-summary-recap"><h3>Tóm tắt toàn chương</h3>${chapterLessons.map((lesson, i) => `<article class="chapter-recap-lesson"><h4>${i + 1}. ${escape(lesson.title)}</h4><ul>${(lesson.summary || []).map(item => `<li>${escape(item)}</li>`).join('')}</ul></article>`).join('')}</div>
  ${terms.length ? `<div class="chapter-summary-block" id="chapter-summary-terms"><h3>Thuật ngữ và khái niệm trọng tâm</h3><ul class="chapter-term-list">${terms.map(term => `<li><span class="chapter-term">${escape(term.text)}</span><small>Bài ${term.lessonNumber}</small></li>`).join('')}</ul></div>` : ''}
  ${formulas.length ? `<div class="chapter-summary-block" id="chapter-summary-formulas"><h3>Công thức cần nhớ</h3>${formulas.map(formula => `<div class="lesson-formula-card"><p class="formula-name">${escape(formula.name)} <small>· ${escape(formula.lessonTitle)}</small></p><div class="lesson-formula">${escape(formula.expression)}</div>${formula.variables?.length ? `<ul class="formula-variables">${formula.variables.map(variable => `<li><strong>${escape(variable.symbol)}</strong>: ${escape(variable.meaning)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div>` : ''}
  ${review.length ? `<div class="chapter-summary-block" id="chapter-summary-review"><h3>Câu hỏi ôn tập</h3>${review.map(({ lesson, questions }) => `<article class="chapter-review-lesson"><h4>${escape(lesson.title)}</h4><ol>${questions.map(question => `<li>${escape(question)} <a class="text-link" href="#${escape(lesson.id)}-check">Làm câu hỏi trắc nghiệm →</a></li>`).join('')}</ol></article>`).join('')}</div>` : ''}
  <div class="chapter-summary-progress" id="chapter-progress-summary" data-completed="${stats.done}" data-total="${stats.total}">
    <div class="chapter-progress-head"><span>Tiến độ chương</span><strong id="chapter-progress-summary-text">${stats.done}/${stats.total} bài học · ${stats.percent}%</strong></div>
    <div class="bar-track"><i id="chapter-progress-summary-bar" style="width:${stats.percent}%"></i></div>
    <button class="button button-primary chapter-complete-btn" id="complete-chapter" type="button" ${allDone ? 'disabled' : ''}>${allDone ? 'Đã hoàn thành chương ✓' : 'Đánh dấu hoàn thành chương'}</button>
  </div>
  <nav class="chapter-pagination" aria-label="Điều hướng chương">
    ${prev ? `<a class="chapter-nav-card chapter-nav-prev" data-chapter-nav="prev" rel="prev" href="${chapterHref(courseId, prev.id)}"><small>← Chương trước</small><strong>Chương ${prev.number}: ${escape(prev.title)}</strong></a>` : '<span class="chapter-nav-placeholder" aria-hidden="true"></span>'}
    <a class="chapter-nav-card chapter-nav-course" data-chapter-nav="course" href="student-course.html?id=${encodeURIComponent(courseId)}"><small>Giáo trình</small><strong>Về ${escape(courseTitle(courseId))}</strong></a>
    ${next ? `<a class="chapter-nav-card chapter-nav-next" data-chapter-nav="next" rel="next" href="${chapterHref(courseId, next.id)}"><small>Chương tiếp →</small><strong>Chương ${next.number}: ${escape(next.title)}</strong></a>` : '<span class="chapter-nav-placeholder" aria-hidden="true"></span>'}
  </nav>
</section>`;
}

function escapeSelectorAttr(value) { return String(value).replace(/["\\]/g, '\\$&'); }

function refreshChapterProgress(chapterLessons = activeChapterLessons) {
  const entries = progress();
  const completedIds = new Set(entries.filter(entry => entry.state === 'completed').map(entry => entry.lessonId));
  const total = chapterLessons.length;
  const done = chapterLessons.filter(lesson => completedIds.has(lesson.id)).length;
  const percent = total ? Math.round(done / total * 100) : 0;
  const text = `${done}/${total} bài học · ${percent}%`;
  for (const [cardSelector, textSelector, barSelector] of [['#chapter-progress', '#chapter-progress-text', '#chapter-progress-bar'], ['#chapter-progress-summary', '#chapter-progress-summary-text', '#chapter-progress-summary-bar']]) {
    const card = document.querySelector(cardSelector);
    if (card) { card.dataset.completed = String(done); card.dataset.total = String(total); }
    const textTarget = document.querySelector(textSelector);
    if (textTarget) textTarget.textContent = text;
    const bar = document.querySelector(barSelector);
    if (bar) bar.style.width = `${percent}%`;
  }
  chapterLessons.forEach(lesson => {
    const completed = completedIds.has(lesson.id);
    const root = document.getElementById(lesson.id);
    if (root) {
      root.classList.toggle('is-completed', completed);
      const button = root.querySelector('[data-lesson-complete]');
      if (button) { button.disabled = completed; button.textContent = completed ? 'Đã hoàn thành ✓' : 'Đánh dấu hoàn thành'; button.setAttribute('aria-pressed', String(completed)); }
      const state = root.querySelector('.lesson-complete-state');
      if (state) state.textContent = completed ? 'Đã hoàn thành phần này.' : 'Hoàn thành phần này để tiến độ chương được cập nhật.';
    }
    const tocStatus = document.querySelector(`[data-toc-status="${escapeSelectorAttr(lesson.id)}"]`);
    if (tocStatus) { tocStatus.classList.toggle('is-done', completed); tocStatus.setAttribute('aria-label', completed ? 'Đã hoàn thành' : 'Chưa hoàn thành'); }
    const tocLink = document.querySelector(`#chapter-toc-links [data-toc-target="${escapeSelectorAttr(lesson.id)}"]`);
    if (tocLink) tocLink.classList.toggle('is-completed', completed);
  });
  const completeButton = document.querySelector('#complete-chapter');
  if (completeButton) {
    const allDone = total > 0 && done === total;
    completeButton.disabled = allDone;
    completeButton.textContent = allDone ? 'Đã hoàn thành chương ✓' : 'Đánh dấu hoàn thành chương';
  }
}

function setupLessonInteractions(lesson, root, checks) {
  if (lesson.simulation) setupLessonSimulation(lesson.simulation, root.querySelector('.lesson-simulation'));
  const sessionStarted = Date.now();
  const checkResults = new Map();
  const persistScore = () => {
    if (!checkResults.size) return;
    const correct = [...checkResults.values()].filter(Boolean).length;
    const prior = progressEntry(lesson.id) || {};
    saveLessonProgress(lesson.id, prior.state || 'in-progress', { lastScore: Math.round(correct / checks.length * 100), lastStudiedAt: new Date().toISOString() });
  };
  root.querySelectorAll('[data-check-submit]').forEach(button => button.addEventListener('click', () => {
    const checkIndex = Number(button.dataset.checkSubmit);
    const check = checks[checkIndex];
    if (!check) return;
    const selected = root.querySelector(`input[name="lesson-answer-${escapeSelectorAttr(lesson.id)}-${checkIndex}"]:checked`);
    const feedback = root.querySelector(`[data-check-feedback="${checkIndex}"]`);
    if (!feedback) return;
    if (!selected) { feedback.textContent = 'Hãy chọn một đáp án.'; feedback.className = 'lesson-quiz-feedback'; return; }
    const correct = Number(selected.value) === check.answerIndex;
    checkResults.set(checkIndex, correct);
    feedback.textContent = correct ? `Chính xác. ${check.explanation || ''}` : `Chưa đúng. Đáp án phù hợp: "${check.options[check.answerIndex]}". ${check.explanation || ''}`;
    feedback.className = `lesson-quiz-feedback ${correct ? 'feedback-correct' : 'feedback-error'}`;
    persistScore();
  }));
  const completeButton = root.querySelector('[data-lesson-complete]');
  completeButton?.addEventListener('click', () => {
    const entry = progressEntry(lesson.id);
    const elapsed = Math.max(0, Math.floor((Date.now() - sessionStarted) / 1000));
    const now = new Date().toISOString();
    saveLessonProgress(lesson.id, 'completed', { completedAt: entry?.completedAt || now, lastStudiedAt: now, timeSpentSeconds: (entry?.timeSpentSeconds || 0) + elapsed });
    refreshChapterProgress();
  });
}

function setupChapterToc() {
  const toc = document.querySelector('#chapter-toc');
  const links = [...document.querySelectorAll('#chapter-toc-links a[href^="#"]')];
  if (!toc || !links.length) return;
  const panel = toc.querySelector('details.chapter-toc-panel');
  const mobile = window.matchMedia('(max-width: 900px)');
  if (panel && mobile.matches) panel.open = false;
  links.forEach(link => link.addEventListener('click', () => { if (mobile.matches && panel) panel.open = false; }));
  const targets = links.map(link => ({ link, target: document.getElementById(link.getAttribute('href').slice(1)) })).filter(item => item.target);
  if (!targets.length) return;
  let ticking = false;
  const updateActive = () => {
    ticking = false;
    const line = window.scrollY + 150;
    let current = targets[0];
    for (const item of targets) if (item.target.getBoundingClientRect().top + window.scrollY <= line) current = item;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = targets[targets.length - 1];
    targets.forEach(item => {
      const active = item === current;
      item.link.classList.toggle('active', active);
      if (active) item.link.setAttribute('aria-current', 'true');
      else item.link.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; window.requestAnimationFrame(updateActive); } }, { passive: true });
  const backToTop = document.querySelector('#back-to-top');
  const updateBackToTop = () => { if (backToTop) backToTop.hidden = window.scrollY < 520; };
  window.addEventListener('scroll', updateBackToTop, { passive: true });
  backToTop?.addEventListener('click', () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    history.replaceState(null, '', location.pathname + location.search);
    backToTop.hidden = true;
  });
  const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (hash) {
    const jump = () => {
      const target = document.getElementById(hash);
      if (!target) return;
      try { target.scrollIntoView({ block: 'start', behavior: 'instant' }); } catch { target.scrollIntoView(); }
    };
    requestAnimationFrame(() => { jump(); requestAnimationFrame(jump); });
  }
  updateActive();
  updateBackToTop();
}

function renderChapter() {
  const header = document.querySelector('#chapter-header');
  const content = document.querySelector('#chapter-content');
  const tocTarget = document.querySelector('#chapter-toc-content');
  const tocAside = document.querySelector('#chapter-toc');
  if (!content) return;
  const params = new URLSearchParams(location.search);
  const chapterId = params.get('chapter');
  const courseParam = params.get('course');
  const found = chapterId ? findChapter(chapterId, courseParam) : null;
  if (!found) {
    const backCourse = courses.find(course => course.id === courseParam);
    if (header) header.innerHTML = `<p class="eyebrow">Chương học</p><h1 class="workspace-title">Không tìm thấy chương học</h1><p class="workspace-intro chapter-desc">Địa chỉ chương không hợp lệ hoặc chương chưa có trong giáo trình. Hãy quay lại giáo trình để chọn chương bạn muốn học.</p><p class="chapter-error-links"><a class="button button-primary" href="student-courses.html" data-chapter-nav="courses">← Về giáo trình</a>${backCourse ? ` <a class="button button-ghost" href="student-course.html?id=${encodeURIComponent(backCourse.id)}">Xem khóa ${escape(backCourse.title)}</a>` : ''}</p>`;
    content.innerHTML = '';
    if (tocTarget) tocTarget.innerHTML = '';
    if (tocAside) tocAside.hidden = true;
    document.title = 'Không tìm thấy chương | EconPlay';
    return;
  }
  const { courseId, chapter } = found;
  const course = courses.find(item => item.id === courseId);
  const chapterList = curriculum.find(item => item.courseId === courseId)?.chapters || [];
  const chapterIndex = chapterList.findIndex(item => item.id === chapter.id);
  const prev = chapterIndex > 0 ? chapterList[chapterIndex - 1] : null;
  const next = chapterIndex >= 0 && chapterIndex < chapterList.length - 1 ? chapterList[chapterIndex + 1] : null;
  const chapterLessons = chapterLessonsOf(courseId, chapter);
  activeChapterLessons = chapterLessons;
  const hashId = decodeURIComponent(location.hash.replace(/^#/, ''));
  const resumeLesson = chapterLessons.find(lesson => lesson.id === hashId) || chapterLessons.find(lesson => !isCompleted(lesson.id));
  if (resumeLesson && !isCompleted(resumeLesson.id)) {
    const priorResume = progressEntry(resumeLesson.id);
    if (priorResume?.state !== 'in-progress') saveLessonProgress(resumeLesson.id, 'in-progress', { startedAt: priorResume?.startedAt || new Date().toISOString() });
  }
  const stats = chapterStats(chapterLessons);
  const totalMinutes = chapterLessons.reduce((sum, lesson) => sum + (Number(lesson.estimatedMinutes) || 0), 0);
  const objectives = [...new Set(chapterLessons.flatMap(lesson => lesson.learningObjectives || []))];
  const video = chapter.video?.src ? chapter.video : null;
  const chapterEmbeddedVideo = !video && courseId === 'microeconomics' && chapter.id === 'micro-ch02' ? MICRO_CH2_VIDEO : null;
  const courseName = course?.title || courseTitle(courseId);
  document.title = `Chương ${chapter.number}: ${chapter.title} | EconPlay`;

  if (header) {
    header.innerHTML = `<a class="text-link chapter-back" href="student-course.html?id=${encodeURIComponent(courseId)}">← ${escape(courseName)}</a>
<p class="eyebrow">${escape(courseName)} · Chương ${chapter.number}</p>
<h1 class="workspace-title">Chương ${chapter.number}: ${escape(chapter.title)}</h1>
<p class="workspace-intro chapter-desc">${escape(chapter.description || '')}</p>
<p class="chapter-meta"><span>${chapterLessons.length} bài học</span><span>${totalMinutes} phút học dự kiến</span>${video ? `<span>Video mở đầu ${video.durationSeconds ? `${video.durationSeconds} giây` : ''}</span>` : ''}</p>
<div class="chapter-progress-card" id="chapter-progress" data-completed="${stats.done}" data-total="${stats.total}"><div class="chapter-progress-head"><span>Tiến độ chương</span><strong id="chapter-progress-text">${stats.done}/${stats.total} bài học · ${stats.percent}%</strong></div><div class="bar-track"><i id="chapter-progress-bar" style="width:${stats.percent}%"></i></div></div>
${objectives.length ? `<div class="chapter-objectives"><h2>Mục tiêu học tập tổng hợp</h2><ul>${objectives.map(item => `<li>${escape(item)}</li>`).join('')}</ul></div>` : ''}`;
  }

  if (!chapterLessons.length) {
    content.innerHTML = `<section class="workspace-panel chapter-empty"><p class="eyebrow">Chương ${chapter.number}</p><h2>Chương này chưa có bài học</h2><p>Nội dung chi tiết của chương đang được phát triển. Bạn có thể quay lại giáo trình để học các chương khác.</p><p><a class="button button-primary" href="student-course.html?id=${encodeURIComponent(courseId)}">← Về giáo trình</a></p></section>`;
    if (tocTarget) tocTarget.innerHTML = '';
    if (tocAside) tocAside.hidden = true;
    return;
  }

  const tocItems = [];
  if (video) tocItems.push({ anchor: 'chapter-video', icon: '▶', label: 'Video mở đầu', kind: 'video' });
  else if (chapterEmbeddedVideo) tocItems.push({ anchor: 'chapter-video', icon: '▶', label: 'Video minh họa', kind: 'video' });
  chapterLessons.forEach((lesson, i) => tocItems.push({ anchor: lesson.id, icon: String(i + 1), label: lesson.title, kind: 'lesson', lessonId: lesson.id }));
  tocItems.push({ anchor: 'chapter-summary', icon: '✓', label: 'Tổng kết chương', kind: 'summary' });
  if (tocTarget) tocTarget.innerHTML = `<details class="chapter-toc-panel" open><summary>Mục lục chương</summary><nav class="chapter-toc-list" id="chapter-toc-links" aria-label="Mục lục chương">${tocItems.map(item => `<a href="#${escape(item.anchor)}" data-toc-target="${escape(item.anchor)}" class="toc-link toc-${item.kind}"><span class="toc-num" aria-hidden="true">${escape(item.icon)}</span><span class="toc-label">${escape(item.label)}</span>${item.kind === 'lesson' ? `<i class="toc-status" data-toc-status="${escape(item.lessonId)}" aria-hidden="true"></i>` : ''}</a>`).join('')}</nav></details>`;

  content.innerHTML = `${video ? chapterVideoMarkup(chapter) : chapterEmbeddedVideo ? embeddedVideoMarkup(chapterEmbeddedVideo) : ''}${chapterLessons.map((lesson, index) => lessonPartMarkup(lesson, index, chapter, chapterLessons.length)).join('\n')}${chapterSummaryMarkup(chapter, courseId, chapterLessons, { prev, next })}`;

  chapterLessons.forEach(lesson => {
    const root = document.getElementById(lesson.id);
    if (root) setupLessonInteractions(lesson, root, checkList(lesson));
  });
  document.querySelector('#complete-chapter')?.addEventListener('click', () => {
    const now = new Date().toISOString();
    chapterLessons.forEach(lesson => {
      const entry = progressEntry(lesson.id);
      saveLessonProgress(lesson.id, 'completed', { completedAt: entry?.completedAt || now, lastStudiedAt: now });
    });
    refreshChapterProgress(chapterLessons);
  });
  refreshChapterProgress(chapterLessons);
  setupChapterToc();
}

function renderLessonRedirect() {
  const content = document.querySelector('#lesson-content');
  if (!content) return;
  const id = new URLSearchParams(location.search).get('id');
  const lesson = lessons.find(item => item.id === id);
  if (!lesson) {
    const sidebar = document.querySelector('#lesson-sidebar-content');
    if (sidebar) sidebar.innerHTML = '<p class="eyebrow">Bài học</p><h2>Không tìm thấy bài học</h2><p><a class="text-link" href="student-courses.html">← Về giáo trình</a></p>';
    content.innerHTML = `<p class="eyebrow">Bài học</p><h1 class="workspace-title">Không tìm thấy bài học</h1><p class="workspace-intro">Bài học "${escape(id || '')}" không tồn tại trong giáo trình. Hãy quay lại giáo trình để chọn chương hoặc bài học phù hợp.</p><p><a class="button button-primary" href="student-courses.html">← Về giáo trình</a></p>`;
    document.title = 'Không tìm thấy bài học | EconPlay';
    return;
  }
  const chapter = chapterOf(lesson);
  const target = chapterHref(lesson.courseId, lesson.chapterId, lesson.id);
  document.title = `${lesson.title} | EconPlay`;
  content.innerHTML = `<div class="lesson-redirect"><p class="eyebrow">${escape(courseTitle(lesson.courseId))} · Chương ${chapter?.number ?? ''}</p><h1 class="workspace-title">${escape(lesson.title)}</h1><p class="workspace-intro">Bài học này nằm trong trang chương${chapter ? ` Chương ${chapter.number}: ${escape(chapter.title)}` : ''}. Đang chuyển đến đúng phần học…</p><p><a class="button button-primary" href="${target}">Mở chương học ngay →</a></p></div>`;
  location.replace(target);
}

export async function setupLearning() {
  if (!document.querySelector('#course-list,#course-detail,#lesson-content,#chapter-content,#student-course-progress-body')) return;
  await loadCurriculum();
  if (document.querySelector('#course-list')) renderCourses();
  if (document.querySelector('#course-detail')) renderCourseDetail();
  if (document.querySelector('#chapter-content')) renderChapter();
  if (document.querySelector('#lesson-content')) renderLessonRedirect();
  if (document.querySelector('#student-course-progress-body')) renderDashboardProgress();
}

export { calculateMarket };
