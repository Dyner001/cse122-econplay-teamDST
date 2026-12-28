import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIMULATION_CALCULATORS } from '../js/learning-calculations.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'data', 'lessons-src');
const curriculum = JSON.parse(await readFile(path.join(root, 'data', 'curriculum.json'), 'utf8'));
const supportedSims = new Set([...Object.keys(SIMULATION_CALCULATORS), 'classify', 'game-theory']);
const chapterIndex = new Map();
for (const course of curriculum) for (const chapter of course.chapters) chapterIndex.set(chapter.id, { courseId: course.courseId, number: chapter.number, title: chapter.title });

function normalizeDeep(value) {
  if (typeof value === 'string') return value.normalize('NFC');
  if (Array.isArray(value)) return value.map(normalizeDeep);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalizeDeep(v)]));
  return value;
}

const errors = [];
const files = (await readdir(srcDir)).filter(name => name.endsWith('.json')).sort();
const byChapter = new Map();
const seenIds = new Set();

for (const file of files) {
  let data;
  try {
    data = JSON.parse(await readFile(path.join(srcDir, file), 'utf8'));
  } catch (error) {
    errors.push(`${file}: JSON lỗi — ${error.message}`);
    continue;
  }
  if (!Array.isArray(data)) { errors.push(`${file}: nội dung phải là mảng bài học`); continue; }
  for (const lesson of data) {
    const where = `${file} :: ${lesson.id || '(thiếu id)'}`;
    const chapter = chapterIndex.get(lesson.chapterId);
    if (!chapter) errors.push(`${where}: chapterId không tồn tại (${lesson.chapterId})`);
    else if (chapter.courseId !== lesson.courseId) errors.push(`${where}: courseId không khớp chương`);
    if (!lesson.id || !/^[a-z]+-\d+-\d+$/.test(lesson.id) && !/^micro-2-\d$/.test(lesson.id)) errors.push(`${where}: id không đúng quy ước`);
    if (seenIds.has(lesson.id)) errors.push(`${where}: id bị trùng`);
    seenIds.add(lesson.id);
    for (const key of ['title', 'slug', 'description', 'prerequisites']) if (typeof lesson[key] !== 'string' || !lesson[key].trim()) errors.push(`${where}: thiếu ${key}`);
    if (!Array.isArray(lesson.learningObjectives) || lesson.learningObjectives.length < 2) errors.push(`${where}: cần ít nhất 2 mục tiêu học tập`);
    if (!Number.isFinite(lesson.estimatedMinutes) || lesson.estimatedMinutes < 5) errors.push(`${where}: estimatedMinutes không hợp lệ`);
    if (!Array.isArray(lesson.sections) || lesson.sections.length < 1) errors.push(`${where}: thiếu sections`);
    for (const section of lesson.sections || []) {
      if (!section.heading || !section.explanation) errors.push(`${where}: section thiếu heading/explanation`);
      if (!Array.isArray(section.keyPoints) || section.keyPoints.length < 1) errors.push(`${where}: section "${section.heading}" thiếu keyPoints`);
    }
    if (!Array.isArray(lesson.formulas)) errors.push(`${where}: formulas phải là mảng`);
    for (const formula of lesson.formulas || []) if (!formula.name || !formula.expression) errors.push(`${where}: formula thiếu name/expression`);
    if (!Array.isArray(lesson.examples) || lesson.examples.length < 1) errors.push(`${where}: cần ít nhất 1 ví dụ`);
    for (const example of lesson.examples || []) for (const key of ['title', 'context', 'calculation', 'interpretation']) if (!example[key]) errors.push(`${where}: ví dụ thiếu ${key}`);
    const checks = Array.isArray(lesson.knowledgeChecks) && lesson.knowledgeChecks.length ? lesson.knowledgeChecks : (lesson.knowledgeCheck ? [lesson.knowledgeCheck] : []);
    if (checks.length < 1) errors.push(`${where}: cần ít nhất 1 câu kiểm tra`);
    for (const check of checks) {
      if (!check.question) errors.push(`${where}: câu kiểm tra thiếu question`);
      if (!Array.isArray(check.options) || check.options.length !== 4) errors.push(`${where}: câu kiểm tra phải có đúng 4 lựa chọn`);
      if (!Number.isInteger(check.answerIndex) || check.answerIndex < 0 || check.answerIndex >= (check.options || []).length) errors.push(`${where}: answerIndex ngoài phạm vi`);
      if (!check.explanation) errors.push(`${where}: câu kiểm tra thiếu explanation`);
    }
    if (!Array.isArray(lesson.exercises) || lesson.exercises.length < 1) errors.push(`${where}: cần ít nhất 1 bài tập`);
    for (const exercise of lesson.exercises || []) {
      if (!exercise.question || !exercise.answer) errors.push(`${where}: bài tập thiếu question/answer`);
      if (!Array.isArray(exercise.steps) || exercise.steps.length < 1) errors.push(`${where}: bài tập thiếu steps`);
    }
    if (!Array.isArray(lesson.summary) || lesson.summary.length < 1) errors.push(`${where}: thiếu summary`);
    if (!lesson.simulation || !lesson.simulation.type) errors.push(`${where}: thiếu simulation`);
    else {
      if (!supportedSims.has(lesson.simulation.type)) errors.push(`${where}: simulation type không hỗ trợ (${lesson.simulation.type})`);
      if (!lesson.simulation.question) errors.push(`${where}: simulation thiếu question`);
      if (lesson.simulation.type === 'classify') {
        const config = lesson.simulation.config || {};
        if (!Array.isArray(config.categories) || config.categories.length < 2) errors.push(`${where}: classify cần ≥2 categories`);
        if (!Array.isArray(config.items) || config.items.length < 2) errors.push(`${where}: classify cần ≥2 items`);
        for (const item of config.items || []) if (!Number.isInteger(item.category) || item.category < 0 || item.category >= (config.categories || []).length) errors.push(`${where}: classify item.category ngoài phạm vi`);
      }
      if (lesson.simulation.type === 'game-theory') {
        const config = lesson.simulation.config || {};
        if (!Array.isArray(config.rows) || !Array.isArray(config.cols) || config.rows.length !== 2 || config.cols.length !== 2) errors.push(`${where}: game-theory cần rows/cols 2×2`);
        const payoffs = config.payoffs || [];
        if (!Array.isArray(payoffs) || payoffs.length !== 2 || payoffs.some(row => !Array.isArray(row) || row.length !== 2 || row.some(cell => !Array.isArray(cell) || cell.length !== 2))) errors.push(`${where}: game-theory payoffs phải là 2×2×2`);
      }
    }
    const raw = JSON.stringify(lesson);
    if (/TODO|placeholder|đang cập nhật|coming soon|lorem ipsum/i.test(raw)) errors.push(`${where}: còn nội dung tạm/placeholder`);
    if (!byChapter.has(lesson.chapterId)) byChapter.set(lesson.chapterId, []);
    byChapter.get(lesson.chapterId).push({
      id: lesson.id,
      courseId: lesson.courseId,
      chapterId: lesson.chapterId,
      title: lesson.title,
      slug: lesson.slug,
      description: lesson.description,
      learningObjectives: lesson.learningObjectives,
      prerequisites: lesson.prerequisites,
      estimatedMinutes: lesson.estimatedMinutes,
      difficulty: lesson.difficulty || 'Cơ bản',
      scenario: lesson.scenario || '',
      sections: lesson.sections,
      formulas: lesson.formulas || [],
      examples: lesson.examples,
      simulation: lesson.simulation,
      knowledgeCheck: checks[0],
      knowledgeChecks: checks,
      exercises: lesson.exercises,
      summary: lesson.summary,
      source: lesson.source || undefined,
      previousLessonId: null,
      nextLessonId: null
    });
  }
}

if (errors.length) {
  console.error(`Có ${errors.length} lỗi dữ liệu:`);
  for (const message of errors) console.error(' - ' + message);
  process.exit(1);
}

const built = [];
const chaptersOut = [];
for (const course of curriculum) {
  const courseLessons = [];
  for (const chapter of course.chapters) {
    const items = byChapter.get(chapter.id) || [];
    for (const lesson of items) courseLessons.push(lesson);
    const chapterItem = {
      id: chapter.id,
      courseId: course.courseId,
      number: chapter.number,
      title: chapter.title,
      description: chapter.description,
      video: chapter.video,
      lessonIds: items.map(item => item.id)
    };
    const nextChapter = course.chapters.find(item => item.number === chapter.number + 1);
    chapterItem.nextChapterId = nextChapter ? nextChapter.id : null;
    chaptersOut.push(chapterItem);
  }
  courseLessons.forEach((lesson, index) => {
    lesson.previousLessonId = index > 0 ? courseLessons[index - 1].id : null;
    lesson.nextLessonId = index < courseLessons.length - 1 ? courseLessons[index + 1].id : null;
  });
  built.push(...courseLessons);
}

const normalized = normalizeDeep(built);
await mkdir(path.join(root, 'data'), { recursive: true });
await writeFile(path.join(root, 'data', 'lessons.json'), JSON.stringify(normalized, null, 2) + '\n', 'utf8');

const coursesPath = path.join(root, 'data', 'courses.json');
if (existsSync(coursesPath)) {
  const coursesData = JSON.parse(await readFile(coursesPath, 'utf8'));
  for (const course of coursesData) {
    const chapters = curriculum.find(item => item.courseId === course.id)?.chapters || [];
    course.availableChapters = chapters.filter(chapter => (byChapter.get(chapter.id) || []).length > 0).map(chapter => chapter.number);
    course.chapterCount = chapters.length;
  }
  await writeFile(coursesPath, '[\n' + coursesData.map(item => '  ' + JSON.stringify(item)).join(',\n') + '\n]\n', 'utf8');
}
await writeFile(path.join(root, 'data', 'chapters.json'), '[\n' + normalizeDeep(chaptersOut).map(item => '  ' + JSON.stringify(item)).join(',\n') + '\n]\n', 'utf8');

console.log(`Đã tạo data/lessons.json: ${normalized.length} bài học.`);
for (const course of curriculum) {
  const total = normalized.filter(item => item.courseId === course.courseId).length;
  console.log(`\n${course.courseId} (${total} bài):`);
  for (const chapter of course.chapters) {
    const items = byChapter.get(chapter.id) || [];
    console.log(`  ${chapter.id} — ${items.length} bài${items.length ? ': ' + items.map(item => item.id).join(', ') : ' (THIẾU)'}`);
  }
}
