import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  calculateMarket, calculateEquilibrium, calculateCpi, calculateInflation, calculateUnemploymentRate,
  calculateGdp, calculateMidpointElasticity, calculateTotalRevenue, calculatePpf, calculatePriceControl,
  calculateTaxSubsidy, calculateSurplus, calculateElasticityScenario, calculateBudgetLine, calculateConsumerChoice,
  calculateProduction, calculateCosts, calculateCompetitiveFirm, calculateMonopoly, calculateExternality,
  calculatePositiveExternality, calculateLaborMarket, calculateGdpComponents, calculateGdpDeflator,
  calculateCpiBasket, calculateUnemployment, calculateBusinessCycle, calculateAdAs, calculateFiscalMultiplier,
  calculateBudgetPath, calculateMoneyMultiplier, calculateMonetaryPolicy, calculateGrowth, calculateExchangeRate,
  calculateRealInterest, SIMULATION_CALCULATORS
} from '../js/learning-calculations.js';
import { SIM_META } from '../js/lesson-simulations.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async relative => JSON.parse(await readFile(path.join(root, relative), 'utf8'));

const errors = [];
const warnings = [];
const fail = message => errors.push(message);
const approx = (actual, expected, tolerance, label) => {
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) fail(`Tính toán sai: ${label} — nhận ${actual}, kỳ vọng ≈ ${expected} (±${tolerance})`);
};
const throwsRange = (fn, label) => {
  try { fn(); fail(`Kiểm tra biên: ${label} — lẽ ra phải báo lỗi RangeError`); }
  catch (error) { if (!(error instanceof RangeError)) fail(`Kiểm tra biên: ${label} — lỗi không phải RangeError: ${error.message}`); }
};

const curriculum = await readJson('data/curriculum.json');
const lessons = await readJson('data/lessons.json');
const courses = await readJson('data/courses.json');
const chaptersOut = await readJson('data/chapters.json');

if (!Array.isArray(curriculum) || curriculum.length !== 2) fail('curriculum.json phải có đúng 2 khóa học');
if (!Array.isArray(lessons)) fail('lessons.json phải là mảng bài học');
if (!Array.isArray(courses) || courses.length !== 2) fail('courses.json phải có đúng 2 khóa học');

const courseIds = new Set(curriculum.map(course => course.courseId));
const chapterIndex = new Map();
const chapterOrder = new Map();
for (const course of curriculum) {
  const order = [];
  for (const chapter of course.chapters) {
    chapterIndex.set(chapter.id, { courseId: course.courseId, number: chapter.number, title: chapter.title, video: chapter.video });
    order.push(chapter.id);
  }
  chapterOrder.set(course.courseId, order);
  if (course.chapters.length !== 10) fail(`${course.courseId}: phải có 10 chương trong curriculum`);
}

const normalize = value => typeof value === 'string' ? value.normalize('NFC') : Array.isArray(value) ? value.map(normalize) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)])) : value;
const nfcEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
if (!nfcEqual(lessons, normalize(lessons))) fail('lessons.json chứa chuỗi chưa chuẩn hóa NFC');
if (!nfcEqual(chaptersOut, normalize(chaptersOut))) fail('chapters.json chứa chuỗi chưa chuẩn hóa NFC');

const byId = new Map();
const slugs = new Set();
const byChapter = new Map();
const byCourse = new Map();
const sourceIssues = [];

for (const lesson of lessons) {
  const where = lesson.id || '(thiếu id)';
  if (!lesson.id || typeof lesson.id !== 'string') fail(`${where}: thiếu id`);
  if (byId.has(lesson.id)) fail(`${where}: id bị trùng`);
  byId.set(lesson.id, lesson);
  if (!slugs.has(lesson.slug)) slugs.add(lesson.slug); else fail(`${where}: slug bị trùng (${lesson.slug})`);
  const chapter = chapterIndex.get(lesson.chapterId);
  if (!chapter) fail(`${where}: chapterId không hợp lệ (${lesson.chapterId})`);
  else if (chapter.courseId !== lesson.courseId) fail(`${where}: courseId không khớp chương`);
  if (!courseIds.has(lesson.courseId)) fail(`${where}: courseId không hợp lệ`);
  if (!lesson.title?.trim() || !lesson.description?.trim() || !lesson.slug?.trim()) fail(`${where}: thiếu title/description/slug`);
  if (!/^[a-z]+-(\d+)-(\d+)$/.test(lesson.id) && !/^micro-2-\d$/.test(lesson.id)) fail(`${where}: id sai quy ước`);
  if (!Array.isArray(lesson.learningObjectives) || lesson.learningObjectives.length < 2 || lesson.learningObjectives.length > 4) fail(`${where}: cần 2–4 mục tiêu học tập`);
  if (typeof lesson.prerequisites !== 'string' || !lesson.prerequisites.trim()) fail(`${where}: thiếu prerequisites`);
  if (!Number.isFinite(lesson.estimatedMinutes) || lesson.estimatedMinutes < 10 || lesson.estimatedMinutes > 20) fail(`${where}: estimatedMinutes ngoài khoảng 10–20 (${lesson.estimatedMinutes})`);
  if (!lesson.difficulty) fail(`${where}: thiếu difficulty`);
  if (typeof lesson.scenario !== 'string' || lesson.scenario.trim().length < 20) fail(`${where}: thiếu tình huống mở đầu`);
  if (!Array.isArray(lesson.sections) || lesson.sections.length < 1) fail(`${where}: thiếu sections`);
  for (const section of lesson.sections || []) {
    if (!section.heading?.trim() || !section.explanation?.trim()) fail(`${where}: section thiếu heading/explanation`);
    if (!Array.isArray(section.keyPoints) || section.keyPoints.length < 1) fail(`${where}: section "${section.heading}" thiếu keyPoints`);
  }
  if (!Array.isArray(lesson.formulas)) fail(`${where}: formulas phải là mảng`);
  for (const formula of lesson.formulas || []) {
    if (!formula.name?.trim() || !formula.expression?.trim()) fail(`${where}: formula thiếu name/expression`);
    if (!Array.isArray(formula.variables) || formula.variables.length < 1 || formula.variables.some(variable => !variable.symbol || !variable.meaning)) fail(`${where}: formula "${formula.name}" thiếu variables hợp lệ`);
  }
  if (!Array.isArray(lesson.examples) || lesson.examples.length < 1) fail(`${where}: cần ít nhất 1 ví dụ`);
  for (const example of lesson.examples || []) {
    for (const key of ['title', 'context', 'calculation', 'interpretation']) if (typeof example[key] !== 'string' || !example[key].trim()) fail(`${where}: ví dụ thiếu ${key}`);
  }
  if (!JSON.stringify(lesson.examples || []).toLowerCase().includes('giả định')) warnings.push(`${where}: ví dụ chưa thấy ghi chú "giả định"`);
  const checks = Array.isArray(lesson.knowledgeChecks) && lesson.knowledgeChecks.length ? lesson.knowledgeChecks : (lesson.knowledgeCheck ? [lesson.knowledgeCheck] : []);
  if (checks.length < 1) fail(`${where}: cần ít nhất 1 câu kiểm tra`);
  if (!Array.isArray(lesson.knowledgeChecks)) fail(`${where}: knowledgeChecks phải là mảng để renderer hiển thị nhiều câu`);
  for (const [checkIndex, check] of checks.entries()) {
    if (!check.question?.trim()) fail(`${where}: câu kiểm tra ${checkIndex + 1} thiếu question`);
    if (!Array.isArray(check.options) || check.options.length !== 4) fail(`${where}: câu kiểm tra ${checkIndex + 1} phải có đúng 4 lựa chọn`);
    else {
      if (check.options.some(option => typeof option !== 'string' || !option.trim())) fail(`${where}: câu kiểm tra ${checkIndex + 1} có lựa chọn rỗng`);
      if (new Set(check.options.map(option => option.trim().toLowerCase())).size !== 4) fail(`${where}: câu kiểm tra ${checkIndex + 1} có lựa chọn trùng nhau`);
    }
    if (!Number.isInteger(check.answerIndex) || check.answerIndex < 0 || check.answerIndex >= (check.options || []).length) fail(`${where}: câu kiểm tra ${checkIndex + 1} answerIndex ngoài phạm vi`);
    if (!check.explanation?.trim()) fail(`${where}: câu kiểm tra ${checkIndex + 1} thiếu explanation`);
  }
  if (!Array.isArray(lesson.exercises) || lesson.exercises.length < 1) fail(`${where}: cần ít nhất 1 bài tập`);
  for (const [exerciseIndex, exercise] of (lesson.exercises || []).entries()) {
    if (!exercise.question?.trim() || !exercise.answer?.trim()) fail(`${where}: bài tập ${exerciseIndex + 1} thiếu question/answer`);
    if (!Array.isArray(exercise.steps) || exercise.steps.length < 1 || exercise.steps.some(step => !step?.trim())) fail(`${where}: bài tập ${exerciseIndex + 1} thiếu steps`);
  }
  if (!Array.isArray(lesson.summary) || lesson.summary.length < 1) fail(`${where}: thiếu summary`);

  // Simulation
  const simulation = lesson.simulation;
  if (!simulation || !simulation.type) fail(`${where}: thiếu simulation`);
  else {
    if (!simulation.question?.trim()) fail(`${where}: simulation thiếu question`);
    if (!simulation.assumptions?.trim()) fail(`${where}: simulation thiếu assumptions`);
    if (simulation.type === 'classify') {
      const config = simulation.config || {};
      if (!Array.isArray(config.categories) || config.categories.length < 2) fail(`${where}: classify cần ≥2 categories`);
      if (!Array.isArray(config.items) || config.items.length < 2) fail(`${where}: classify cần ≥2 items`);
      if (!config.title?.trim()) fail(`${where}: classify thiếu title`);
      for (const [itemIndex, item] of (config.items || []).entries()) {
        if (!item.text?.trim()) fail(`${where}: classify item ${itemIndex + 1} thiếu text`);
        if (!Number.isInteger(item.category) || item.category < 0 || item.category >= (config.categories || []).length) fail(`${where}: classify item ${itemIndex + 1} category ngoài phạm vi`);
        if (!item.explanation?.trim()) fail(`${where}: classify item ${itemIndex + 1} thiếu explanation`);
      }
    } else if (simulation.type === 'game-theory') {
      const config = simulation.config || {};
      if (!Array.isArray(config.rows) || !Array.isArray(config.cols) || config.rows.length !== 2 || config.cols.length !== 2) fail(`${where}: game-theory cần rows/cols 2×2`);
      const payoffs = config.payoffs || [];
      if (!Array.isArray(payoffs) || payoffs.length !== 2 || payoffs.some(row => !Array.isArray(row) || row.length !== 2 || row.some(cell => !Array.isArray(cell) || cell.length !== 2 || cell.some(value => !Number.isFinite(value))))) fail(`${where}: game-theory payoffs phải là 2×2×2 số`);
      if (!Array.isArray(config.nash) || config.nash.length !== 2 || config.nash.some(index => index < 0 || index > 1)) fail(`${where}: game-theory nash không hợp lệ`);
    } else {
      const meta = SIM_META[simulation.type];
      const compute = SIMULATION_CALCULATORS[simulation.type];
      if (!meta || !compute) { fail(`${where}: simulation type không hỗ trợ (${simulation.type})`); }
      else {
        const config = simulation.config || {};
        const overrides = config.defaults || config;
        const ids = new Set(meta.params.map(param => param.id));
        for (const key of Object.keys(overrides)) if (!ids.has(key)) fail(`${where}: simulation config có khóa lạ "${key}" (${simulation.type})`);
        const values = {};
        meta.params.forEach(param => { values[param.id] = param.default; });
        meta.params.forEach(param => { if (Object.prototype.hasOwnProperty.call(overrides, param.id)) values[param.id] = overrides[param.id]; });
        for (const param of meta.params) {
          const value = values[param.id];
          if (param.type === 'select') {
            if (!param.options.some(option => String(option.value) === String(value))) fail(`${where}: giá trị "${value}" không thuộc lựa chọn của ${param.id}`);
          } else {
            const number = Number(value);
            if (!Number.isFinite(number)) fail(`${where}: ${param.id} không phải số hữu hạn`);
            else {
              if (number < param.min || number > param.max) fail(`${where}: ${param.id} = ${number} ngoài khoảng [${param.min}, ${param.max}]`);
              if (param.step > 0 && Math.abs((number - param.min) / param.step - Math.round((number - param.min) / param.step)) > 1e-9) fail(`${where}: ${param.id} = ${number} lệch bước ${param.step}`);
            }
          }
        }
        try {
          const payload = meta.computePayload ? meta.computePayload(values) : { ...values };
          const result = compute(payload);
          const flatNumbers = [];
          const collect = value => { if (typeof value === 'number') flatNumbers.push(value); else if (Array.isArray(value)) value.forEach(collect); else if (value && typeof value === 'object') Object.values(value).forEach(collect); };
          collect(result);
          if (flatNumbers.some(number => !Number.isFinite(number))) fail(`${where}: kết quả mô phỏng có số không hữu hạn`);
          const built = meta.build(values, result, simulation);
          if (!built || !Array.isArray(built.outputs) || built.outputs.length < 1) fail(`${where}: mô phỏng không có kết quả hiển thị`);
          if (!built.chart || !String(built.chart).includes('<svg')) fail(`${where}: mô phỏng không tạo được SVG`);
          if (!built.explanation?.trim()) fail(`${where}: mô phỏng thiếu explanation`);
        } catch (error) {
          fail(`${where}: mô phỏng lỗi khi chạy với cấu hình bài học — ${error.message}`);
        }
      }
    }
  }

  // Source
  const source = lesson.source;
  if (!source) fail(`${where}: thiếu nguồn tham khảo`);
  else {
    if (!source.textbook?.trim() || !source.section?.trim()) fail(`${where}: source thiếu textbook/section`);
    if (Boolean(source.printPages) !== Boolean(source.pdfPages)) fail(`${where}: source phải có cả printPages và pdfPages hoặc không có cả hai`);
    if (!source.note?.trim()) warnings.push(`${where}: source thiếu ghi chú`);
    const isSupplemented = /Không nằm trong bản trích PDF|biên soạn/i.test(source.section) && !source.printPages && !source.pdfPages;
    if (isSupplemented && !/không có|Không có|không nằm|biên soạn/i.test(source.note || '')) sourceIssues.push(`${where}: nguồn bổ sung thiếu ghi chú giải thích`);
    if (!source.printPages && !source.pdfPages && !isSupplemented) sourceIssues.push(`${where}: thiếu trang nguồn nhưng không ghi rõ là nội dung biên soạn bổ sung`);
  }

  const raw = JSON.stringify(lesson);
  const markers = [/TODO/i, /placeholder/i, /lorem ipsum/i, /coming soon/i, /đang cập nhật/i, /\(THIẾU\)/i, /cần kiểm tra lại/i, /cần xem lại/i, /hmm\b/i, /cần cẩn thận/i, /tôi quên/i, /Đúng vậy tôi/i, /đang được phát triển/i];
  for (const marker of markers) if (marker.test(raw)) fail(`${where}: còn nội dung tạm/lỗi soạn thảo (${marker})`);

  if (!byChapter.has(lesson.chapterId)) byChapter.set(lesson.chapterId, []);
  byChapter.get(lesson.chapterId).push(lesson);
  if (!byCourse.has(lesson.courseId)) byCourse.set(lesson.courseId, []);
  byCourse.get(lesson.courseId).push(lesson);
}

// Chapter coverage and lesson requirements
const expectedTotal = 0;
let totalExpected = 0;
for (const course of curriculum) {
  for (const chapter of course.chapters) {
    const items = byChapter.get(chapter.id) || [];
    if (items.length < 3) fail(`${chapter.id}: chỉ có ${items.length} bài học (cần 3–5)`);
    if (items.length > 5) fail(`${chapter.id}: có ${items.length} bài học (vượt 5)`);
    totalExpected += items.length;
  }
}
for (const id of ['micro-2-1', 'micro-2-2', 'micro-2-3', 'micro-2-4']) {
  const lesson = byId.get(id);
  if (!lesson) fail(`Thiếu bài mẫu giữ nguyên: ${id}`);
  else if (lesson.courseId !== 'microeconomics' || lesson.chapterId !== 'micro-ch02') fail(`${id}: sai courseId/chapterId`);
}

// Lesson order, links, previous/next chain
for (const course of curriculum) {
  const ordered = [];
  for (const chapterId of chapterOrder.get(course.courseId)) ordered.push(...(byChapter.get(chapterId) || []));
  ordered.forEach((lesson, index) => {
    const expectedPrev = index > 0 ? ordered[index - 1].id : null;
    const expectedNext = index < ordered.length - 1 ? ordered[index + 1].id : null;
    if (lesson.previousLessonId !== expectedPrev) fail(`${lesson.id}: previousLessonId = ${lesson.previousLessonId}, kỳ vọng ${expectedPrev}`);
    if (lesson.nextLessonId !== expectedNext) fail(`${lesson.id}: nextLessonId = ${lesson.nextLessonId}, kỳ vọng ${expectedNext}`);
  });
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  if (first && first.previousLessonId !== null) fail(`${first.id}: bài đầu khóa phải có previousLessonId = null`);
  if (last && last.nextLessonId !== null) fail(`${last.id}: bài cuối khóa phải có nextLessonId = null`);
  const listed = byCourse.get(course.courseId) || [];
  if (listed.length !== ordered.length) fail(`${course.courseId}: số bài lệch giữa lessons.json và thứ tự chương`);
}

// courses.json / chapters.json consistency
for (const course of courses) {
  const curriculumCourse = curriculum.find(item => item.courseId === course.id);
  if (!curriculumCourse) { fail(`courses.json có courseId lạ ${course.id}`); continue; }
  const expectedChapters = curriculumCourse.chapters.map(chapter => chapter.number);
  if (!Array.isArray(course.availableChapters) || course.availableChapters.join(',') !== expectedChapters.join(',')) fail(`courses.json ${course.id}: availableChapters chưa đủ 1–10`);
  if (course.chapterCount !== 10) fail(`courses.json ${course.id}: chapterCount phải là 10`);
}
if (!Array.isArray(chaptersOut) || chaptersOut.length !== 20) fail('chapters.json phải có 20 chương');
for (const chapter of chaptersOut) {
  const items = byChapter.get(chapter.id) || [];
  if (!Array.isArray(chapter.lessonIds) || chapter.lessonIds.join(',') !== items.map(lesson => lesson.id).join(',')) fail(`chapters.json ${chapter.id}: lessonIds không khớp lessons.json`);
  if (chapter.courseId !== chapterIndex.get(chapter.id)?.courseId) fail(`chapters.json ${chapter.id}: courseId sai`);
  if (JSON.stringify(chapter.video) !== JSON.stringify(chapterIndex.get(chapter.id)?.video)) fail(`chapters.json ${chapter.id}: video không khớp curriculum.json`);
}

// Optional chapter intro video (top of the chapter's first lesson, or every lesson when placement is "all-lessons")
for (const course of curriculum) {
  for (const chapter of course.chapters) {
    if (!chapter.video) continue;
    const video = chapter.video;
    const where = `${chapter.id}.video`;
    if (typeof video.src !== 'string' || !/^video\/[a-z0-9-]+\.mp4$/.test(video.src)) fail(`${where}: src phải là tệp .mp4 trong thư mục video/`);
    if (typeof video.poster !== 'string' || !/^video\/[a-z0-9-]+\.webp$/.test(video.poster)) fail(`${where}: poster phải là tệp .webp trong thư mục video/`);
    if (!video.title) fail(`${where}: thiếu title`);
    if (!Number.isFinite(video.durationSeconds) || video.durationSeconds <= 0 || video.durationSeconds > 60) fail(`${where}: durationSeconds không hợp lệ`);
    if (video.placement !== undefined && video.placement !== 'all-lessons') fail(`${where}: placement không hợp lệ (chỉ hỗ trợ "all-lessons")`);
    for (const file of [video.src, video.poster]) if (typeof file === 'string' && !existsSync(path.join(root, file))) fail(`${where}: thiếu tệp ${file}`);
    if (!byChapter.get(chapter.id)?.length) fail(`${where}: chương chưa có bài học để gắn video`);
  }
}
if (sourceIssues.length) for (const issue of sourceIssues) warnings.push(issue);

// ---------------- Calculator unit tests ----------------
// Market & equilibrium
const equilibrium = calculateEquilibrium({ demandIntercept: 100, demandSlope: 2, supplyIntercept: 20, supplySlope: 2 });
approx(equilibrium.price, 20, 1e-9, 'P* cầu cung mặc định');
approx(equilibrium.quantity, 60, 1e-9, 'Q* cầu cung mặc định');
approx(calculateMarket({ price: 15 }).shortage, 20, 1e-9, 'thiếu hụt tại P=15');
approx(calculateMarket({ price: 25 }).surplus, 20, 1e-9, 'dư cung tại P=25');
if (calculateMarket({ price: 20 }).state !== 'equilibrium') fail('Trạng thái tại P=20 phải là equilibrium');
throwsRange(() => calculateEquilibrium({ demandIntercept: 100, demandSlope: 0, supplyIntercept: 20, supplySlope: 0 }), 'cân bằng khi hai độ dốc bằng 0');
throwsRange(() => calculateMarket({ price: -1 }), 'giá âm');

// Price controls, tax, subsidy, surplus
const ceiling = calculatePriceControl({ policy: 'ceiling', level: 15 });
approx(ceiling.shortage, 20, 1e-9, 'trần giá 15 gây thiếu hụt 20');
approx(ceiling.quantityTraded, 50, 1e-9, 'trần giá 15 lượng giao dịch 50');
const floor = calculatePriceControl({ policy: 'floor', level: 25 });
approx(floor.surplus, 20, 1e-9, 'sàn giá 25 gây dư cung 20');
const nonBinding = calculatePriceControl({ policy: 'ceiling', level: 25 });
if (nonBinding.binding || Math.abs(nonBinding.effectivePrice - 20) > 1e-9) fail('Trần giá không ràng buộc phải giữ giá cân bằng 20');
const tax = calculateTaxSubsidy({ instrument: 'tax', amount: 5 });
approx(tax.buyerPrice, 22.5, 1e-9, 'thuế 5 giá người mua 22,5');
approx(tax.sellerPrice, 17.5, 1e-9, 'thuế 5 giá người bán 17,5');
approx(tax.quantity, 55, 1e-9, 'thuế 5 lượng 55');
approx(tax.governmentRevenue, 275, 1e-9, 'thuế 5 doanh thu thuế 275');
approx(tax.dwl, 12.5, 1e-9, 'thuế 5 tổn thất vô ích 12,5');
const subsidy = calculateTaxSubsidy({ instrument: 'subsidy', amount: 5 });
approx(subsidy.buyerPrice, 17.5, 1e-9, 'trợ cấp 5 giá người mua 17,5');
approx(subsidy.sellerPrice, 22.5, 1e-9, 'trợ cấp 5 giá người bán 22,5');
approx(subsidy.quantity, 65, 1e-9, 'trợ cấp 5 lượng 65');
approx(subsidy.governmentCost, 325, 1e-9, 'trợ cấp 5 chi phí chính phủ 325');
approx(calculateSurplus({ price: 20 }).totalSurplus, 1800, 1e-9, 'thặng dư tại cân bằng 1800');
approx(calculateSurplus({ price: 20 }).consumerSurplus, 900, 1e-9, 'thặng dư tiêu dùng tại cân bằng 900');
const surplusAt15 = calculateSurplus({ price: 15 });
approx(surplusAt15.consumerSurplus, 1125, 1e-9, 'thặng dư tiêu dùng tại P=15');
approx(surplusAt15.producerSurplus, 625, 1e-9, 'thặng dư sản xuất tại P=15');
approx(surplusAt15.deadweightLoss, 50, 1e-9, 'tổn thất vô ích tại P=15');
throwsRange(() => calculateTaxSubsidy({ amount: -2 }), 'thuế âm');

// Elasticity, budget, consumer choice
const elasticity = calculateMidpointElasticity({ price1: 20, quantity1: 60, price2: 15, quantity2: 70 });
approx(elasticity.value, (10 / 65) / (-5 / 17.5), 1e-9, 'độ co giãn điểm giữa');
if (elasticity.type !== 'khong-co-gian') fail('Độ co giãn |e| ≈ 0,538 phải là không co giãn');
const elasticityScenario = calculateElasticityScenario({ price: 15, basePrice: 20 });
approx(elasticityScenario.revenue1, 1200, 1e-9, 'doanh thu ban đầu 1200');
approx(elasticityScenario.revenue2, 1050, 1e-9, 'doanh thu mới 1050');
throwsRange(() => calculateMidpointElasticity({ price1: 0, quantity1: 0, price2: 0, quantity2: 0 }), 'độ co giãn với giá/lượng trung bình 0');
const budget = calculateBudgetLine({ income: 300, priceX: 30, priceY: 15, quantityX: 4 });
approx(budget.remaining, 180, 1e-9, 'ngân sách còn lại 180');
approx(budget.maxYWithX, 12, 1e-9, 'số Y tối đa khi mua 4 X là 12');
throwsRange(() => calculateBudgetLine({ income: 300, priceX: 0, priceY: 15 }), 'giá hàng X bằng 0');
throwsRange(() => calculateBudgetLine({ income: 300, priceX: 30, priceY: 15, quantityX: 11 }), 'mua vượt ngân sách');
const choice = calculateConsumerChoice({ income: 300, priceX: 30, priceY: 15, alpha: 0.5 });
approx(choice.quantityX, 5, 1e-9, 'lựa chọn Qx = 5');
approx(choice.quantityY, 10, 1e-9, 'lựa chọn Qy = 10');
approx(choice.spendingX + choice.spendingY, 300, 1e-9, 'chi tiêu hết ngân sách');

// Production & costs
const production = calculateProduction({ labor: 4 });
approx(production.total, 64, 1e-9, 'sản lượng L=4 bằng 64');
approx(production.marginal, 24, 1e-9, 'sản phẩm cận biên L=4 bằng 24');
approx(production.average, 16, 1e-9, 'sản phẩm bình quân L=4 bằng 16');
approx(production.discreteMarginal, 23.5, 1e-9, 'sản phẩm cận biên rời rạc L=4 bằng 23,5');
approx(calculateProduction({ labor: 0 }).total, 0, 1e-9, 'sản lượng L=0 bằng 0');
const costs = calculateCosts({ quantity: 4, fixedCost: 20 });
approx(costs.variableCost, 16, 1e-9, 'biến phí Q=4 bằng 16');
approx(costs.totalCost, 36, 1e-9, 'tổng chi phí Q=4 bằng 36');
approx(costs.marginalCost, 6, 1e-9, 'MC tại Q=4 bằng 6');
approx(costs.averageTotalCost, 9, 1e-9, 'ATC tại Q=4 bằng 9');
approx(calculateCosts({ quantity: 0 }).averageTotalCost, 0, 1e-9, 'ATC tại Q=0 quy ước 0');
const firmProfit = calculateCompetitiveFirm({ price: 10, fixedCost: 20 });
approx(firmProfit.quantity, 8, 1e-9, 'hãng cạnh tranh P=10 sản lượng 8');
approx(firmProfit.profit, 12, 1e-9, 'hãng cạnh tranh P=10 lợi nhuận 12');
if (firmProfit.decision !== 'profit') fail('Hãng P=10, FC=20 phải có lợi nhuận');
const firmLoss = calculateCompetitiveFirm({ price: 5, fixedCost: 20 });
approx(firmLoss.quantity, 3, 1e-9, 'hãng cạnh tranh P=5 sản lượng 3');
approx(firmLoss.profit, -15.5, 1e-9, 'hãng cạnh tranh P=5 lỗ 15,5');
if (firmLoss.decision !== 'loss-but-produce') fail('Hãng P=5, FC=20 phải tiếp tục sản xuất trong ngắn hạn');
const firmShutdown = calculateCompetitiveFirm({ price: 1, fixedCost: 20 });
if (firmShutdown.quantity !== 0 || firmShutdown.decision !== 'shutdown' || firmShutdown.profit !== -20) fail('Hãng P=1 phải đóng cửa, sản lượng 0, lỗ −20');
throwsRange(() => calculateCompetitiveFirm({ price: -3 }), 'giá âm cho hãng cạnh tranh');
const monopoly = calculateMonopoly({});
approx(monopoly.optimalQuantity, 16, 1e-9, 'độc quyền sản lượng tối ưu 16');
approx(monopoly.optimalPrice, 12, 1e-9, 'độc quyền giá tối ưu 12');
approx(monopoly.marginalRevenue, 4, 1e-9, 'độc quyền MR tại Q*=16 bằng MC=4');
approx(monopoly.optimalProfit, 128, 1e-9, 'độc quyền lợi nhuận tối ưu 128');
approx(monopoly.competitiveQuantity, 32, 1e-9, 'độc quyền sản lượng cạnh tranh 32');
approx(monopoly.deadweightLoss, 64, 1e-9, 'độc quyền tổn thất vô ích 64');
throwsRange(() => calculateMonopoly({ demandSlope: 0 }), 'độc quyền với độ dốc cầu 0');

// Externalities
const negative = calculateExternality({ tax: 0 });
approx(negative.privateQuantity, 60, 1e-9, 'ngoại ứng âm lượng tư nhân 60');
approx(negative.privatePrice, 20, 1e-9, 'ngoại ứng âm giá tư nhân 20');
approx(negative.socialQuantity, 48, 1e-9, 'ngoại ứng âm lượng xã hội 48');
approx(negative.taxAtOptimum, 12, 1e-9, 'thuế Pigou tối ưu 12');
approx(negative.deadweightLoss, 90, 1e-9, 'ngoại ứng âm DWL khi thuế 0 bằng 90');
const corrected = calculateExternality({ tax: 12 });
approx(corrected.quantity, 48, 1e-9, 'ngoại ứng âm thuế 12 đạt lượng xã hội 48');
approx(corrected.buyerPrice, 26, 1e-9, 'ngoại ứng âm thuế 12 giá người mua 26');
approx(corrected.sellerPrice, 14, 1e-9, 'ngoại ứng âm thuế 12 giá người bán 14');
approx(corrected.deadweightLoss, 0, 1e-9, 'ngoại ứng âm thuế tối ưu DWL 0');
approx(corrected.taxRevenue, 576, 1e-9, 'ngoại ứng âm thuế tối ưu doanh thu 576');
const positiveNone = calculatePositiveExternality({ subsidy: 0 });
approx(positiveNone.privateQuantity, 60, 1e-9, 'ngoại ứng dương lượng tư nhân 60');
approx(positiveNone.socialQuantity, 70, 1e-9, 'ngoại ứng dương lượng xã hội 70');
approx(positiveNone.deadweightLoss, 50, 1e-9, 'ngoại ứng dương DWL khi trợ cấp 0 bằng 50');
const positiveFull = calculatePositiveExternality({ subsidy: 10 });
approx(positiveFull.quantity, 70, 1e-9, 'ngoại ứng dương trợ cấp 10 đạt lượng xã hội 70');
approx(positiveFull.buyerPrice, 15, 1e-9, 'ngoại ứng dương trợ cấp 10 giá người mua 15');
approx(positiveFull.sellerPrice, 25, 1e-9, 'ngoại ứng dương trợ cấp 10 giá người bán 25');
approx(positiveFull.deadweightLoss, 0, 1e-9, 'ngoại ứng dương trợ cấp tối ưu DWL 0');
throwsRange(() => calculateExternality({ tax: -5 }), 'thuế Pigou âm');
const labor = calculateLaborMarket({ wage: 20 });
if (labor.state !== 'equilibrium') fail('Thị trường lao động W=20 phải cân bằng');

// PPF
const ppf = calculatePpf({ coffeeAllocation: 50 });
approx(ppf.coffee, 50, 1e-9, 'PPF cà phê 50');
approx(ppf.rice, 100, 1e-9, 'PPF gạo 100');
approx(ppf.opportunityCost, 2, 1e-9, 'PPF chi phí cơ hội cà phê = 2 gạo');
approx(calculatePpf({ coffeeAllocation: 150 }).coffee, 100, 1e-9, 'PPF chặn phân bổ >100');
approx(calculatePpf({ coffeeAllocation: -10 }).coffee, 0, 1e-9, 'PPF chặn phân bổ <0');
approx(calculatePpf({ coffeeAllocation: 50, efficiency: 50 }).coffee, 25, 1e-9, 'PPF hiệu quả 50 giảm nửa sản lượng');
if (calculatePpf({ coffeeAllocation: 50, efficiency: 50 }).onFrontier !== false) fail('PPF hiệu quả 50 không được nằm trên biên');
if (calculatePpf({ coffeeAllocation: 50, efficiency: 100 }).onFrontier !== true) fail('PPF hiệu quả 100 phải nằm trên biên');

// Macro: GDP, CPI, inflation, unemployment
approx(calculateCpi({ currentBasketCost: 1500, baseBasketCost: 1300 }), 1500 / 1300 * 100, 1e-9, 'CPI 1500/1300');
throwsRange(() => calculateCpi({ currentBasketCost: 100, baseBasketCost: 0 }), 'CPI chi phí gốc 0');
approx(calculateInflation({ currentCpi: 109, previousCpi: 100 }), 9, 1e-9, 'lạm phát 109 so với 100');
approx(calculateInflation({ currentCpi: 115.3846, previousCpi: 110 }), (115.3846 - 110) / 110 * 100, 1e-4, 'lạm phát so với CPI kỳ trước 110');
throwsRange(() => calculateInflation({ currentCpi: 109, previousCpi: 0 }), 'lạm phát với CPI trước 0');
approx(calculateUnemploymentRate({ unemployed: 4, laborForce: 70 }), 4 / 70 * 100, 1e-9, 'tỷ lệ thất nghiệp 4/70');
throwsRange(() => calculateUnemploymentRate({ unemployed: 4, laborForce: 0 }), 'tỷ lệ thất nghiệp với lực lượng lao động 0');
throwsRange(() => calculateUnemploymentRate({ unemployed: 80, laborForce: 70 }), 'thất nghiệp vượt lực lượng lao động');
const gdp = calculateGdp({ consumption: 65, investment: 22, governmentSpending: 18, exports: 25, imports: 27 });
approx(gdp, 103, 1e-9, 'GDP = 65+22+18+25−27');
const components = calculateGdpComponents({});
approx(components.gdp, 103, 1e-9, 'GDP thành phần mặc định 103');
approx(components.netExports, -2, 1e-9, 'NX thành phần mặc định −2');
approx(components.shares.consumption, 65 / 103 * 100, 1e-9, 'tỷ trọng C');
approx(components.shares.netExports, -2 / 103 * 100, 1e-9, 'tỷ trọng NX');
throwsRange(() => calculateGdpComponents({ consumption: 0, investment: 0, governmentSpending: 0, exports: 0, imports: 0 }), 'GDP bằng 0 khi tính tỷ trọng');
throwsRange(() => calculateGdp({ consumption: -1, investment: 22, governmentSpending: 18, exports: 25, imports: 27 }), 'tiêu dùng âm');
const deflator = calculateGdpDeflator({});
approx(deflator.nominalCurrent, 6660, 1e-9, 'GDP danh nghĩa hiện tại 6660');
approx(deflator.realCurrent, 5550, 1e-9, 'GDP thực hiện tại 5550');
approx(deflator.deflator, 120, 1e-9, 'chỉ số giảm phát 120');
approx(deflator.nominalGrowth, 33.2, 1e-9, 'tăng trưởng danh nghĩa 33,2%');
approx(deflator.realGrowth, 11, 1e-9, 'tăng trưởng thực 11%');
const basket = calculateCpiBasket({});
approx(basket.baseCost, 1300, 1e-9, 'chi phí giỏ hàng gốc 1300');
approx(basket.currentCost, 1500, 1e-9, 'chi phí giỏ hàng hiện tại 1500');
approx(basket.cpi, 1500 / 1300 * 100, 1e-9, 'CPI giỏ hàng hiện tại');
approx(basket.inflation, (1500 / 1300 * 100 - 100), 1e-9, 'lạm phát giỏ hàng so với 100');
approx(calculateCpiBasket({ previousCpi: 110 }).inflation, (1500 / 1300 * 100 - 110) / 110 * 100, 1e-9, 'lạm phát giỏ hàng so với kỳ trước 110');
throwsRange(() => calculateCpiBasket({ previousCpi: 0 }), 'CPI giỏ hàng kỳ trước 0');
const unemployment = calculateUnemployment({});
approx(unemployment.laborForce, 70, 1e-9, 'lực lượng lao động 70');
approx(unemployment.employed, 66, 1e-9, 'có việc làm 66');
approx(unemployment.outsideLaborForce, 28, 1e-9, 'ngoài lực lượng 28');
approx(unemployment.unemploymentRate, 4 / 70 * 100, 1e-9, 'tỷ lệ thất nghiệp 5,714%');
approx(unemployment.laborForceParticipationRate, 70 / 98 * 100, 1e-9, 'tỷ lệ tham gia 71,43%');
approx(unemployment.employmentRatio, 66 / 98 * 100, 1e-9, 'tỷ lệ có việc trên dân số 67,35%');
approx(calculateUnemployment({ population: 98, laborForce: 120, unemployed: 4 }).laborForce, 98, 1e-9, 'lực lượng lao động không vượt dân số');
throwsRange(() => calculateUnemployment({ population: 0, laborForce: 0, unemployed: 0 }), 'dân số 0');
throwsRange(() => calculateUnemployment({ population: 98, laborForce: 70, unemployed: 80 }), 'thất nghiệp vượt lực lượng lao động');
const cycle0 = calculateBusinessCycle({ year: 0 });
approx(cycle0.actual, 100, 1e-9, 'chu kỳ năm 0 GDP thực tế 100');
approx(cycle0.potential, 100, 1e-9, 'chu kỳ năm 0 GDP tiềm năng 100');
approx(cycle0.outputGap, 0, 1e-9, 'chu kỳ năm 0 khoảng cách 0%');
approx(calculateBusinessCycle({ year: 20 }).year, 12, 1e-9, 'chu kỳ chặn năm tối đa 12');

// AD–AS
const adasBase = calculateAdAs({ adShift: 0, asShift: 0 });
approx(adasBase.quantity, 80, 1e-9, 'AD–AS gốc Y=80');
approx(adasBase.price, 100, 1e-9, 'AD–AS gốc P=100');
approx(adasBase.outputGap, 0, 1e-9, 'AD–AS gốc gap 0%');
const adasRight = calculateAdAs({ adShift: 20 });
approx(adasRight.quantity, 90, 1e-9, 'AD +20 Y=90');
approx(adasRight.price, 110, 1e-9, 'AD +20 P=110');
approx(adasRight.outputGap, 12.5, 1e-9, 'AD +20 gap +12,5%');
const adasLeft = calculateAdAs({ adShift: -20 });
approx(adasLeft.quantity, 70, 1e-9, 'AD −20 Y=70');
approx(adasLeft.price, 90, 1e-9, 'AD −20 P=90');
approx(adasLeft.outputGap, -12.5, 1e-9, 'AD −20 gap −12,5%');
const adasStag = calculateAdAs({ asShift: 20 });
approx(adasStag.quantity, 70, 1e-9, 'AS +20 Y=70');
approx(adasStag.price, 110, 1e-9, 'AS +20 P=110');
approx(adasStag.outputGap, -12.5, 1e-9, 'AS +20 gap −12,5%');
const adasBoth = calculateAdAs({ adShift: 20, asShift: 20 });
approx(adasBoth.quantity, 80, 1e-9, 'AD +20 & AS +20 Y=80');
approx(adasBoth.price, 120, 1e-9, 'AD +20 & AS +20 P=120');
const adasDeep = calculateAdAs({ adShift: -30 });
approx(adasDeep.quantity, 65, 1e-9, 'AD −30 Y=65');
approx(adasDeep.outputGap, -18.75, 1e-9, 'AD −30 gap −18,75%');
throwsRange(() => calculateAdAs({ adShift: NaN }), 'AD–AS với cú sốc NaN');
// Long-run adjustment implied by lesson: AD −20 ⇒ SRAS shifts −20 (P = Y) ⇒ Y=80, P=80
const adasLongRunRecession = calculateAdAs({ adShift: -20, asShift: -20 });
approx(adasLongRunRecession.quantity, 80, 1e-9, 'AD −20, SRAS −20 dài hạn Y=80');
approx(adasLongRunRecession.price, 80, 1e-9, 'AD −20, SRAS −20 dài hạn P=80');
const adasLongRunBoom = calculateAdAs({ adShift: 20, asShift: 20 });
approx(adasLongRunBoom.quantity, 80, 1e-9, 'AD +20, SRAS +20 dài hạn Y=80');
approx(adasLongRunBoom.price, 120, 1e-9, 'AD +20, SRAS +20 dài hạn P=120');

// Fiscal multiplier
const fiscalBase = calculateFiscalMultiplier({ mpc: 0.8, governmentChange: 5, taxChange: 0 });
approx(fiscalBase.spendingMultiplier, 5, 1e-9, 'số nhân chi tiêu MPC 0,8 bằng 5');
approx(fiscalBase.taxMultiplier, -4, 1e-9, 'số nhân thuế MPC 0,8 bằng −4');
approx(fiscalBase.changeFromSpending, 25, 1e-9, 'ΔG=5 làm Y tăng 25');
approx(fiscalBase.newOutput, 120, 1e-9, 'sản lượng mới 120');
approx(fiscalBase.outputGapBefore, -5, 1e-9, 'khoảng cách trước −5%');
approx(fiscalBase.outputGapAfter, 20, 1e-9, 'khoảng cách sau +20%');
const fiscalTaxCut = calculateFiscalMultiplier({ mpc: 0.8, governmentChange: 0, taxChange: -5 });
approx(fiscalTaxCut.changeFromTax, 20, 1e-9, 'ΔT=−5 làm Y tăng 20');
approx(fiscalTaxCut.newOutput, 115, 1e-9, 'sản lượng mới khi giảm thuế 115');
approx(fiscalTaxCut.outputGapAfter, 15, 1e-9, 'khoảng cách sau giảm thuế +15%');
const fiscalBalanced = calculateFiscalMultiplier({ mpc: 0.8, governmentChange: 5, taxChange: 5 });
approx(fiscalBalanced.totalChange, 5, 1e-9, 'ngân sách cân bằng ΔG=ΔT=5 làm Y tăng 5');
approx(fiscalBalanced.newOutput, 100, 1e-9, 'sản lượng mới 100');
const fiscal075 = calculateFiscalMultiplier({ mpc: 0.75, governmentChange: 5, taxChange: 0 });
approx(fiscal075.spendingMultiplier, 4, 1e-9, 'số nhân chi tiêu MPC 0,75 bằng 4');
approx(fiscal075.totalChange, 20, 1e-9, 'ΔG=5 với MPC 0,75 làm Y tăng 20');
approx(calculateFiscalMultiplier({ mpc: 1, governmentChange: 5 }).mpc, 0.95, 1e-9, 'MPC bị chặn tối đa 0,95');
throwsRange(() => calculateFiscalMultiplier({ mpc: -0.1 }), 'MPC âm');

// Budget path
const budgetPath = calculateBudgetPath({});
approx(budgetPath.balance, -3, 1e-9, 'cán cân ngân sách −3');
approx(budgetPath.primaryDeficit, 3, 1e-9, 'thâm hụt cơ bản 3');
approx(budgetPath.effectiveInterest, -0.02, 1e-9, 'r−g = −2%');
approx(budgetPath.path[0], 60, 1e-9, 'nợ năm 0 = 60');
approx(budgetPath.path[1], 60 * 1.04 / 1.06 + 3, 1e-9, 'nợ năm 1 ≈ 61,87');
approx(budgetPath.path[2], (60 * 1.04 / 1.06 + 3) * 1.04 / 1.06 + 3, 1e-9, 'nợ năm 2 ≈ 63,70');
let manualDebt = 60;
for (let year = 1; year <= 10; year += 1) manualDebt = manualDebt * 1.04 / 1.06 + 3;
approx(budgetPath.finalDebt, manualDebt, 1e-9, 'nợ năm 10 khớp công thức lặp');
approx(budgetPath.path.length, 11, 0, 'đường nợ có 11 điểm (năm 0–10)');
approx(calculateBudgetPath({ growthRate: 3, interestRate: 4 }).finalDebt, (() => { let d = 60; for (let i = 0; i < 10; i += 1) d = d * 1.04 / 1.03 + 3; return d; })(), 1e-9, 'nợ cuối kỳ khi g=3%, r=4%');
approx(calculateBudgetPath({ revenue: 25, spending: 25 }).balance, 0, 1e-9, 'ngân sách cân bằng khi thu = chi');
approx(calculateBudgetPath({ revenue: 25, spending: 25 }).finalDebt, (() => { let d = 60; for (let i = 0; i < 10; i += 1) d = d * 1.04 / 1.06; return d; })(), 1e-9, 'nợ giảm khi r < g');
approx(calculateBudgetPath({ spending: 25, revenue: 25, initialDebt: 50, growthRate: 4, interestRate: 5, years: 2 }).finalDebt, (() => { let d = 50; for (let i = 0; i < 2; i += 1) d = d * 1.05 / 1.04; return d; })(), 1e-9, 'bài tập nợ 50%, r=5%, g=4% năm 2');
approx(calculateBudgetPath({ years: 1 }).finalDebt, 60 * 1.04 / 1.06 + 3, 1e-9, 'chọn năm 1');
approx(calculateBudgetPath({ years: 99 }).finalDebt, manualDebt, 1e-9, 'chặn năm tối đa 10');
approx(calculateBudgetPath({ years: -5 }).finalDebt, 60, 1e-9, 'chặn năm tối thiểu 0');
throwsRange(() => calculateBudgetPath({ growthRate: -1 }), 'tăng trưởng âm');
throwsRange(() => calculateBudgetPath({ interestRate: -1 }), 'lãi suất âm');

// Money multiplier
const money = calculateMoneyMultiplier({ reserveRatio: 10, initialDeposit: 100 });
approx(money.multiplier, 10, 1e-9, 'số nhân tiền rr=10% bằng 10');
approx(money.totalDeposits, 1000, 1e-9, 'tổng tiền gửi tối đa 1000');
approx(money.requiredReserves, 100, 1e-9, 'dự trữ bắt buộc 100');
approx(money.totalLoans, 900, 1e-9, 'tổng cho vay 900');
approx(money.newMoney, 900, 1e-9, 'tiền mới tạo ra 900');
approx(money.rounds.length, 8, 0, 'mô phỏng 8 vòng');
approx(money.rounds[0].cumulative, 100, 1e-9, 'tổng tiền gửi sau vòng 1 = 100');
approx(money.rounds[7].cumulative, 100 * (1 - 0.9 ** 8) / 0.1, 1e-9, 'tổng tiền gửi sau vòng 8 ≈ 569,53');
const money20 = calculateMoneyMultiplier({ reserveRatio: 20, initialDeposit: 100 });
approx(money20.multiplier, 5, 1e-9, 'số nhân tiền rr=20% bằng 5');
approx(money20.totalDeposits, 500, 1e-9, 'tổng tiền gửi rr=20% bằng 500');
approx(money20.rounds[7].cumulative, 100 * (1 - 0.8 ** 8) / 0.2, 1e-9, 'tổng tiền gửi sau vòng 8 rr=20% ≈ 416,11');
const moneyExercise = calculateMoneyMultiplier({ reserveRatio: 8, initialDeposit: 200 });
approx(moneyExercise.multiplier, 12.5, 1e-9, 'số nhân tiền rr=8% bằng 12,5');
approx(moneyExercise.totalDeposits, 2500, 1e-9, 'tổng tiền gửi D0=200, rr=8% bằng 2500');
approx(moneyExercise.newMoney, 2300, 1e-9, 'tiền mới D0=200, rr=8% bằng 2300');
approx(calculateMoneyMultiplier({ reserveRatio: 0, initialDeposit: 100 }).multiplier, 100, 1e-9, 'rr bị chặn tối thiểu 1%');
approx(calculateMoneyMultiplier({ reserveRatio: 80, initialDeposit: 100 }).multiplier, 2, 1e-9, 'rr bị chặn tối đa 50%');
throwsRange(() => calculateMoneyMultiplier({ initialDeposit: -10 }), 'tiền gửi ban đầu âm');

// Monetary policy & growth & exchange rate & real interest
const mpBase = calculateMonetaryPolicy({ policyRate: 6 });
approx(mpBase.lendingRate, 9, 1e-9, 'lãi suất cho vay 9%');
approx(mpBase.investment, 46, 1e-9, 'đầu tư I=46');
approx(mpBase.consumption, 52, 1e-9, 'tiêu dùng C=52');
approx(mpBase.adShift, 0, 1e-9, 'ΔAD=0 tại mốc 6%');
approx(mpBase.quantity, 80, 1e-9, 'Y=80 tại mốc 6%');
approx(mpBase.price, 100, 1e-9, 'P=100 tại mốc 6%');
approx(mpBase.outputGap, 0, 1e-9, 'gap 0% tại mốc 6%');
const mp5 = calculateMonetaryPolicy({ policyRate: 5 });
approx(mp5.investment, 52, 1e-9, 'I=52 khi lãi suất 5%');
approx(mp5.consumption, 54, 1e-9, 'C=54 khi lãi suất 5%');
approx(mp5.adShift, 12, 1e-9, 'ΔAD=12 khi lãi suất 5%');
approx(mp5.quantity, 86, 1e-9, 'Y=86 khi lãi suất 5%');
approx(mp5.price, 106, 1e-9, 'P=106 khi lãi suất 5%');
approx(mp5.outputGap, 7.5, 1e-9, 'gap +7,5% khi lãi suất 5%');
const mp4 = calculateMonetaryPolicy({ policyRate: 4 });
approx(mp4.quantity, 92, 1e-9, 'Y=92 khi lãi suất 4%');
approx(mp4.price, 112, 1e-9, 'P=112 khi lãi suất 4%');
approx(mp4.outputGap, 15, 1e-9, 'gap +15% khi lãi suất 4%');
const mp8 = calculateMonetaryPolicy({ policyRate: 8 });
approx(mp8.investment, 34, 1e-9, 'I=34 khi lãi suất 8%');
approx(mp8.consumption, 48, 1e-9, 'C=48 khi lãi suất 8%');
approx(mp8.quantity, 68, 1e-9, 'Y=68 khi lãi suất 8%');
approx(mp8.price, 88, 1e-9, 'P=88 khi lãi suất 8%');
approx(mp8.outputGap, -15, 1e-9, 'gap −15% khi lãi suất 8%');
const mpZero = calculateMonetaryPolicy({ policyRate: 0 });
approx(mpZero.investment, 82, 1e-9, 'I=82 khi lãi suất 0%');
approx(mpZero.consumption, 64, 1e-9, 'C=64 khi lãi suất 0%');
throwsRange(() => calculateMonetaryPolicy({ policyRate: -1 }), 'lãi suất điều hành âm');

const growthBase = calculateGrowth({});
approx(growthBase.finalGdp, 3000 * 1.05 ** 20, 1e-6, 'GDP 3000, 5%, 20 năm');
approx(growthBase.totalGrowth, (1.05 ** 20 - 1) * 100, 1e-6, 'tổng tăng trưởng 165,33%');
approx(growthBase.doublingYearsApprox, 14, 1e-9, 'quy tắc 70: 14 năm');
approx(growthBase.doublingYearsExact, Math.log(2) / Math.log(1.05), 1e-9, 'gấp đôi chính xác 14,21 năm');
const growth2 = calculateGrowth({ initialGdp: 3000, growthRate: 2, years: 30 });
approx(growth2.finalGdp, 3000 * 1.02 ** 30, 1e-6, 'GDP 3000, 2%, 30 năm');
approx(growth2.totalGrowth, (1.02 ** 30 - 1) * 100, 1e-6, 'tổng tăng trưởng 2%, 30 năm 81,14%');
const growth5 = calculateGrowth({ initialGdp: 3000, growthRate: 5, years: 30 });
approx(growth5.finalGdp, 3000 * 1.05 ** 30, 1e-6, 'GDP 3000, 5%, 30 năm');
approx(growth5.totalGrowth, (1.05 ** 30 - 1) * 100, 1e-6, 'tổng tăng trưởng 5%, 30 năm 332,19%');
approx(calculateGrowth({ initialGdp: 5000, growthRate: 7, years: 10 }).finalGdp, 5000 * 1.07 ** 10, 1e-6, 'GDP 5000, 7%, 10 năm');
const growthZero = calculateGrowth({ initialGdp: 3000, growthRate: 0, years: 20 });
approx(growthZero.finalGdp, 3000, 1e-9, 'tăng trưởng 0 giữ nguyên GDP');
if (growthZero.doublingYearsApprox !== null || growthZero.doublingYearsExact !== null) fail('Tăng trưởng 0 phải trả về null thời gian gấp đôi');
approx(calculateGrowth({ initialGdp: 3000, growthRate: 5, years: 99 }).years, 60, 1e-9, 'chặn số năm tối đa 60');
approx(calculateGrowth({ initialGdp: 3000, growthRate: 5, years: -3 }).years, 0, 1e-9, 'chặn số năm tối thiểu 0');
approx(calculateGrowth({ initialGdp: 0, growthRate: 5, years: 10 }).finalGdp, 0, 1e-9, 'GDP ban đầu 0');
throwsRange(() => calculateGrowth({ growthRate: -2 }), 'tăng trưởng âm');

const fxBase = calculateExchangeRate({});
approx(fxBase.realRate, 22000, 1e-9, 'tỷ giá thực mốc 22.000');
approx(fxBase.exportsValue, 60, 1e-9, 'X mốc 60');
approx(fxBase.importsValue, 70, 1e-9, 'M mốc 70');
approx(fxBase.netExports, -10, 1e-9, 'NX mốc −10');
if (fxBase.status !== 'deficit' || fxBase.currencyStatus !== 'stable') fail('Trạng thái mốc phải là deficit/stable');
const fx26 = calculateExchangeRate({ nominalRate: 26000 });
approx(fx26.realRate, 26000 * 110 / 120, 1e-9, 'tỷ giá thực E=26.000');
approx(fx26.exportsValue, 60 + 0.002 * (26000 * 110 / 120 - 22000), 1e-9, 'X tại E=26.000');
approx(fx26.netExports, -8 / 3, 1e-9, 'NX tại E=26.000 ≈ −2,67');
if (fx26.status !== 'deficit' || fx26.currencyStatus !== 'real-depreciation') fail('E=26.000 phải là deficit/real-depreciation');
const fx27 = calculateExchangeRate({ nominalRate: 27000 });
approx(fx27.realRate, 24750, 1e-9, 'tỷ giá thực E=27.000');
approx(fx27.exportsValue, 65.5, 1e-9, 'X tại E=27.000');
approx(fx27.importsValue, 64.5, 1e-9, 'M tại E=27.000');
approx(fx27.netExports, 1, 1e-9, 'NX tại E=27.000 = +1');
if (fx27.status !== 'surplus') fail('E=27.000 phải thặng dư');
const fx25 = calculateExchangeRate({ nominalRate: 25000 });
approx(fx25.realRate, 25000 * 110 / 120, 1e-9, 'tỷ giá thực E=25.000');
approx(fx25.netExports, 60 + 0.002 * (25000 * 110 / 120 - 22000) - (70 - 0.002 * (25000 * 110 / 120 - 22000)), 1e-9, 'NX tại E=25.000 ≈ −6,33');
const fx22 = calculateExchangeRate({ nominalRate: 22000 });
approx(fx22.realRate, 22000 * 110 / 120, 1e-9, 'tỷ giá thực E=22.000');
approx(fx22.netExports, -17 - 1 / 3, 1e-9, 'NX tại E=22.000 ≈ −17,33');
if (fx22.currencyStatus !== 'real-appreciation') fail('E=22.000 phải real-appreciation');
const fxPrice = calculateExchangeRate({ domesticPrice: 130 });
approx(fxPrice.realRate, 24000 * 110 / 130, 1e-9, 'tỷ giá thực khi P=130');
approx(fxPrice.netExports, 60 + 0.002 * (24000 * 110 / 130 - 22000) - (70 - 0.002 * (24000 * 110 / 130 - 22000)), 1e-9, 'NX khi P=130 ≈ −16,77');
if (fxPrice.currencyStatus !== 'real-appreciation') fail('P=130 phải real-appreciation');
throwsRange(() => calculateExchangeRate({ domesticPrice: 0 }), 'mức giá trong nước bằng 0');
throwsRange(() => calculateExchangeRate({ nominalRate: -1 }), 'tỷ giá danh nghĩa âm');

const realInterest = calculateRealInterest({ nominalRate: 9, inflationRate: 5 });
approx(realInterest.exact, (1.09 / 1.05 - 1) * 100, 1e-9, 'lãi suất thực chính xác 9%/5%');
approx(realInterest.approximate, 4, 1e-9, 'xấp xỉ 4%');
approx(realInterest.nominalFuture, 109, 1e-9, 'số tiền danh nghĩa 109 triệu');
approx(realInterest.realFuture, 109 / 1.05, 1e-9, 'sức mua thực 103,81 triệu');
approx(realInterest.realGain, 109 / 1.05 - 100, 1e-9, 'lợi tức thực 3,81 triệu');
const realNegative = calculateRealInterest({ nominalRate: 9, inflationRate: 12 });
approx(realNegative.exact, (1.09 / 1.12 - 1) * 100, 1e-9, 'lãi suất thực âm 9%/12%');
approx(realNegative.realFuture, 109 / 1.12, 1e-9, 'sức mua thực khi lạm phát 12%');
throwsRange(() => calculateRealInterest({ inflationRate: -1 }), 'lạm phát âm');
approx(calculateTotalRevenue({ price: 0, quantity: 100 }), 0, 1e-9, 'doanh thu khi giá 0');

// Report
const byCourseCount = courses.map(course => `${course.id || course.courseId}: ${(byCourse.get(course.id || course.courseId) || []).length} bài`);
console.log(`Đã kiểm tra ${lessons.length} bài học / 20 chương (${byCourseCount.join(' · ')}).`);
const simTypes = {};
for (const lesson of lessons) simTypes[lesson.simulation?.type || 'none'] = (simTypes[lesson.simulation?.type || 'none'] || 0) + 1;
console.log(`Loại mô phỏng đang dùng (${Object.keys(simTypes).length}): ${Object.entries(simTypes).map(([type, count]) => `${type}×${count}`).join(', ')}`);
if (warnings.length) {
  console.log(`\nCảnh báo (${warnings.length}):`);
  for (const warning of warnings) console.log(' - ' + warning);
}
if (errors.length) {
  console.error(`\nCó ${errors.length} lỗi kiểm tra:`);
  for (const message of errors) console.error(' - ' + message);
  process.exit(1);
}
console.log('\nTất cả kiểm tra dữ liệu, liên kết, mô phỏng và phép tính đều đạt.');
