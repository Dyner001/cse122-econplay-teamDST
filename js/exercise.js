import { getData, saveData } from './storage.js';
import { getCollectionRecords, getCollectionState, parseOptions } from './api.js';

let questions = [];
let currentIndex = 0;
let score = 0;
let answered = false;
let startedAt = Date.now();

function renderQuestion() {
  const question = questions[currentIndex];
  document.querySelector('#exercise-progress').textContent = `Câu ${currentIndex + 1} / ${questions.length}`;
  document.querySelector('#exercise-question').textContent = question.question;
  document.querySelector('#exercise-difficulty').textContent = question.difficulty || 'Cơ bản';
  const options = document.querySelector('#exercise-options');
  options.replaceChildren();
  question.options.forEach((option, index) => {
    const label = document.createElement('label');
    label.className = 'answer-option';
    label.htmlFor = `answer-${index}`;
    const input = document.createElement('input');
    input.type = 'radio';
    input.id = `answer-${index}`;
    input.name = 'answer';
    input.value = String(index);
    const letter = document.createElement('span');
    letter.className = 'option-letter';
    letter.textContent = String.fromCharCode(65 + index);
    const text = document.createElement('span');
    text.textContent = option;
    label.append(input, letter, text);
    options.append(label);
  });
  document.querySelector('#exercise-feedback').replaceChildren();
  document.querySelector('#submit-answer').hidden = false;
  document.querySelector('#next-question').hidden = true;
  answered = false;
}

function checkAnswer(event) {
  event.preventDefault();
  if (answered) return;
  const selected = document.querySelector('input[name="answer"]:checked');
  const feedback = document.querySelector('#exercise-feedback');
  feedback.replaceChildren();
  const message = document.createElement('p');
  if (!selected) {
    message.className = 'feedback-error';
    message.textContent = 'Hãy chọn một đáp án trước khi kiểm tra.';
    feedback.append(message);
    return;
  }
  answered = true;
  const question = questions[currentIndex];
  const correctIndex = question.options.indexOf(String(question.correctAnswer));
  const correct = Number(selected.value) === correctIndex;
  if (correct) score += 1;
  document.querySelectorAll('.answer-option').forEach((option, index) => {
    if (index === correctIndex) option.classList.add('answer-correct');
    else if (index === Number(selected.value)) option.classList.add('answer-incorrect');
  });
  message.className = correct ? 'feedback-correct' : 'feedback-error';
  message.textContent = correct ? 'Chính xác!' : 'Chưa chính xác.';
  const explanation = document.createElement('p');
  explanation.textContent = question.explanation || '';
  feedback.append(message, explanation);
  document.querySelector('#submit-answer').hidden = true;
  const next = document.querySelector('#next-question');
  next.hidden = false;
  next.textContent = currentIndex === questions.length - 1 ? 'Xem kết quả →' : 'Câu tiếp theo →';
}

function finishExercise() {
  const user = JSON.parse(localStorage.getItem('econplay_currentUser') || 'null');
  const record = { id: Date.now(), userId: user?.id ?? null, title: 'Luyện tập EconPlay', score, total: questions.length, accuracy: Math.round(score / questions.length * 100), durationSeconds: Math.round((Date.now() - startedAt) / 1000), submittedAt: new Date().toISOString() };
  saveData('submissions', [...getData('submissions', []), record]);
  document.querySelector('#exercise-form').hidden = true;
  document.querySelector('#exercise-summary').hidden = false;
  document.querySelector('#final-score').textContent = `${score}/${questions.length}`;
  document.querySelector('#score-message').textContent = `Độ chính xác ${record.accuracy}%. Kết quả đã được lưu trên thiết bị này.`;
}

export function setupExercise() {
  const form = document.querySelector('#exercise-form');
  const next = document.querySelector('#next-question');
  if (!form || !next) return;
  const state = getCollectionState('exercises');
  questions = getCollectionRecords('exercises').map(item => ({ ...item, options: parseOptions(item.options) }))
    .filter(item => item.question && item.options.length > 1 && item.options.includes(String(item.correctAnswer)));
  if (!questions.length) {
    document.querySelector('#exercise-progress').textContent = 'Luyện tập';
    document.querySelector('#exercise-question').textContent = state.status === 'error' ? state.message : 'Chưa có bài tập trắc nghiệm phù hợp.';
    document.querySelector('#exercise-difficulty').textContent = '';
    form.hidden = true;
    return;
  }
  form.addEventListener('submit', checkAnswer);
  next.addEventListener('click', () => {
    if (!answered) return;
    if (currentIndex < questions.length - 1) { currentIndex += 1; renderQuestion(); }
    else finishExercise();
  });
  renderQuestion();
}

export function renderResults() {
  const target = document.querySelector('#result-history-body');
  if (!target) return;
  const user = JSON.parse(localStorage.getItem('econplay_currentUser') || 'null');
  const records = getData('submissions', []).filter(record => !user || record.userId === user.id).sort((first, second) => second.id - first.id);
  document.querySelector('#result-empty').hidden = records.length > 0;
  target.innerHTML = records.map(record => `<tr><td>${record.title}</td><td>${new Date(record.submittedAt).toLocaleDateString('vi-VN')}</td><td>${record.score}/${record.total}</td><td>${Math.round(record.score / record.total * 100)}%</td><td>${record.accuracy}%</td></tr>`).join('');
  const average = records.length ? Math.round(records.reduce((sum, record) => sum + record.accuracy, 0) / records.length) : 0;
  document.querySelector('#result-overview').innerHTML = `<article><span>Số lần luyện tập</span><strong>${records.length}</strong></article><article><span>Điểm trung bình</span><strong>${average}%</strong></article><article><span>Câu đúng gần nhất</span><strong>${records[0] ? `${records[0].score}/${records[0].total}` : '—'}</strong></article>`;
}
