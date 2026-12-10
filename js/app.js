// ============================================================
// ОСНОВНАЯ ЛОГИКА ПРИЛОЖЕНИЯ
// ============================================================

const app = document.getElementById('app');
const mainNav = document.getElementById('mainNav');
const globalProgress = document.getElementById('globalProgress');

let currentPage = 'learning';
let currentModuleIndex = -1;
let learningView = 'modules';
let viewedTheory = {};
let moduleProgress = {};
let currentMaterialIndex = -1;
let currentTestType = null;

// Экзамен
let examActive = false;
let examTicket = null;
let examAnswers = [];
let examResults = []; // массив { ticketId, score, total, date }

// ============================================================
// ПРОГРЕСС И БЛОКИРОВКА НАВБАРА
// ============================================================
function loadProgress() {
  try {
    const saved = localStorage.getItem('networkExamProgress');
    if (saved) {
      const data = JSON.parse(saved);
      viewedTheory = data.viewedTheory || {};
      moduleProgress = data.moduleProgress || {};
      examResults = data.examResults || [];
    }
  } catch (e) { console.warn('Progress load error', e); }
}

function saveProgress() {
  try {
    localStorage.setItem('networkExamProgress', JSON.stringify({
      viewedTheory, moduleProgress, examResults
    }));
  } catch (e) { console.warn('Progress save error', e); }
}

function allModulesDone() {
  return learningModules.every(m => moduleProgress[m.id]?.testDone);
}

function updateNavLock() {
  const examBtn = document.querySelector('#mainNav button[data-page="exam"]');
  if (!examBtn) return;
  if (allModulesDone()) {
    examBtn.disabled = false;
    examBtn.classList.remove('locked');
    examBtn.title = '';
  } else {
    examBtn.disabled = true;
    examBtn.classList.add('locked');
    examBtn.title = 'Пройдите все модули, чтобы открыть экзамен';
  }
}

function updateGlobalProgress() {
  const total = learningModules.length;
  let done = 0;
  learningModules.forEach(m => {
    if (moduleProgress[m.id]?.testDone) done++;
  });
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  globalProgress.style.width = pct + '%';
}

// ============================================================
// НАВИГАЦИЯ
// ============================================================
function showPage(page) {
  // Блокировка экзамена
  if (page === 'exam' && !allModulesDone()) {
    alert('Пройдите все модули, чтобы открыть экзамен');
    return;
  }
  currentPage = page;
  document.querySelectorAll('#mainNav button').forEach(b => {
    b.classList.toggle('active', b.dataset.page === page);
  });
  render();
}

mainNav.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-page]');
  if (!btn || btn.disabled) return;
  showPage(btn.dataset.page);
});

// ============================================================
// РЕНДЕР
// ============================================================
function render() {
  if (currentPage === 'learning') renderLearning();
  else if (currentPage === 'tests') renderTestsPage();
  else if (currentPage === 'materials') renderMaterials();
  else if (currentPage === 'exam') renderExamPage();
  else if (currentPage === 'results') renderResultsPage();
  updateGlobalProgress();
  updateNavLock();
}

// ============================================================
// ОБУЧЕНИЕ
// ============================================================
function renderLearning() {
  if (learningView === 'modules') renderModulesList();
  else if (learningView === 'theory') renderModuleTheory();
  else if (learningView === 'test') renderModuleTest();
}

function renderModulesList() {
  let html = `
    <div class="glass content-card">
      <h2>Поэтапное обучение</h2>
      <p class="subtitle">Проходите модули по порядку: теория → практика → тест. Прогресс сохраняется.</p>
      <div style="display:flex;flex-direction:column;gap:12px;">
  `;

  learningModules.forEach((m, i) => {
    const prog = moduleProgress[m.id] || {};
    const completed = prog.testDone;
    const theoryRead = viewedTheory[m.id];

    html += `
      <div class="module-card ${completed ? 'completed' : ''}" onclick="openModule(${i})">
        <div class="module-info">
          <h4>${m.title}</h4>
          <p>${m.description}</p>
          <div style="margin-top:8px;">
            ${theoryRead ? '<span class="tag">Теория изучена</span>' : '<span class="tag" style="background:rgba(255,255,255,0.08);color:rgba(255,255,255,0.5);">Теория</span>'}
            ${completed ? `<span class="tag" style="background:rgba(52,199,89,0.3);color:#a8ffb8;">Тест: ${prog.score || 0}%</span>` : '<span class="tag" style="background:rgba(255,255,255,0.08);color:rgba(255,255,255,0.5);">Тест</span>'}
          </div>
        </div>
        <div class="module-badge">${completed ? '✓' : i + 1}</div>
      </div>
    `;
  });

  // Кнопка "Полные результаты"
  html += `</div>
    <div class="actions" style="margin-top:20px;">
      <button class="btn btn-secondary" onclick="showPage('results')">Полные результаты</button>
    </div>
  </div>`;
  app.innerHTML = html;
}

function openModule(index) {
  currentModuleIndex = index;
  const m = learningModules[index];
  if (!viewedTheory[m.id]) {
    viewedTheory[m.id] = true;
    saveProgress();
  }
  learningView = 'theory';
  render();
}

function renderModuleTheory() {
  const m = learningModules[currentModuleIndex];
  const questions = m.questionIds.map(id => examQuestions.find(q => q.id === id)).filter(Boolean);

  let html = `
    <div class="glass content-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
        <button class="btn btn-secondary" style="padding:8px 16px;font-size:0.85rem;" onclick="backToModules()">← К модулям</button>
        <span class="tag">Модуль ${currentModuleIndex + 1} из ${learningModules.length}</span>
      </div>
      <h2>${m.title}</h2>
      <p class="subtitle">Изучите теоретический материал перед тестом</p>
  `;

  questions.forEach((q, qi) => {
    html += `<div class="theory-section" style="margin-bottom:36px;">
      <h3><span class="num">${qi + 1}</span> ${q.title}</h3>`;
    q.theory.forEach(block => {
      if (block.text) html += `<p>${block.text}</p>`;
      if (block.list) html += `<ul>${block.list.map(li => `<li>${li}</li>`).join('')}</ul>`;
    });
    html += `</div>`;
  });

  if (m.extraTheory && m.extraTheory.length > 0) {
    html += `<div style="margin-top:40px;padding-top:24px;border-top:1px solid rgba(255,255,255,0.1);">
      <h3 style="font-size:1.2rem;margin-bottom:20px;color:#a8c0ff;">Дополнительно по модулю</h3>`;
    m.extraTheory.forEach((block) => {
      html += `<div class="theory-section" style="margin-bottom:28px;">
        <h3>${block.heading}</h3>`;
      if (block.text) html += `<p>${block.text}</p>`;
      if (block.list) html += `<ul>${block.list.map(li => `<li>${li}</li>`).join('')}</ul>`;
      html += `</div>`;
    });
    html += `</div>`;
  }

  html += `
      <div class="actions">
        <button class="btn btn-primary" onclick="startModuleTest()">Перейти к тесту →</button>
      </div>
    </div>
  `;

  app.innerHTML = html;
}

function backToModules() {
  learningView = 'modules';
  currentModuleIndex = -1;
  render();
}

function startModuleTest() {
  learningView = 'test';
  const m = learningModules[currentModuleIndex];
  if (!m.testQuestions) {
    startTest('single', 5);
  } else {
    startModuleTestWithQuestions(m.testQuestions, m.title);
  }
  renderModuleTestContainer();
}

function renderModuleTestContainer() {
  const m = learningModules[currentModuleIndex];
  app.innerHTML = `
    <div class="glass content-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
        <button class="btn btn-secondary" style="padding:8px 16px;font-size:0.85rem;" onclick="backToModules()">← К модулям</button>
        <span class="tag">Тест модуля ${currentModuleIndex + 1}</span>
      </div>
      <h2>${m.title} — тест</h2>
      <p class="subtitle">Вопросы только по материалу этого модуля</p>
      <div id="testContent"></div>
    </div>
  `;
  renderTest();
}

// ============================================================
// СТРАНИЦА ТЕСТОВ
// ============================================================
function renderTestsPage() {
  if (currentTestType) {
    renderTestPage();
    return;
  }

  const types = [
    { key: 'single', name: 'Одиночный выбор', desc: 'Один правильный вариант из нескольких' },
    { key: 'multiple', name: 'Множественный выбор', desc: 'Несколько правильных вариантов' },
    { key: 'matching', name: 'Сопоставление', desc: 'Соотнесите элементы двух списков' },
    { key: 'text', name: 'Текстовый ввод', desc: 'Введите ответ вручную' }
  ];

  let html = `
    <div class="glass content-card">
      <h2>Тесты</h2>
      <p class="subtitle">Выберите тип теста. Вопросы случайные, время ограничено.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:16px;">
  `;
  types.forEach(t => {
    html += `
      <div class="material-item" onclick="openTestType('${t.key}')">
        <h4>${t.name}</h4>
        <p>${t.desc}</p>
        <div style="margin-top:10px;">
          <span class="tag">${testBank[t.key].length} вопросов в банке</span>
        </div>
      </div>
    `;
  });
  html += `</div></div>`;
  app.innerHTML = html;
}

function openTestType(type) {
  currentTestType = type;
  startTest(type, 5);
  renderTestPage();
}

function renderTestPage() {
  const names = {
    single: 'Одиночный выбор',
    multiple: 'Множественный выбор',
    matching: 'Сопоставление',
    text: 'Текстовый ввод'
  };

  app.innerHTML = `
    <div class="glass content-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
        <button class="btn btn-secondary" style="padding:8px 16px;font-size:0.85rem;" onclick="backToTestList()">← К тестам</button>
        <span class="tag">${names[currentTestType]}</span>
      </div>
      <div id="testContent"></div>
    </div>
  `;
  renderTest();
}

function backToTestList() {
  clearInterval(testState.timerInterval);
  currentTestType = null;
  render();
}

// ============================================================
// МАТЕРИАЛЫ
// ============================================================
function renderMaterials() {
  if (currentMaterialIndex >= 0) {
    renderMaterialDetail();
    return;
  }

  let html = `
    <div class="glass content-card">
      <h2>Справочник</h2>
      <p class="subtitle">Все 30 тем экзамена. Открывайте для повторения.</p>
      <div class="materials-grid">
  `;

  examQuestions.forEach((q, i) => {
    html += `
      <div class="material-item" onclick="openMaterial(${i})">
        <h4>${q.id}. ${q.title}</h4>
        <p>${q.short}</p>
      </div>
    `;
  });

  html += `</div></div>`;
  app.innerHTML = html;
}

function openMaterial(index) {
  currentMaterialIndex = index;
  render();
}

function renderMaterialDetail() {
  const q = examQuestions[currentMaterialIndex];

  let html = `
    <div class="glass content-card">
      <div class="material-detail">
        <button class="back-btn" onclick="backToMaterials()">← К справочнику</button>
        <h2>${q.id}. ${q.title}</h2>
        <p class="subtitle">${q.short}</p>
        <div style="margin-top:20px;">
  `;

  q.theory.forEach(block => {
    html += `<div class="theory-section">`;
    if (block.heading) html += `<h3>${block.heading}</h3>`;
    if (block.text) html += `<p>${block.text}</p>`;
    if (block.list) html += `<ul>${block.list.map(li => `<li>${li}</li>`).join('')}</ul>`;
    html += `</div>`;
  });

  html += `</div></div></div>`;
  app.innerHTML = html;
}

function backToMaterials() {
  currentMaterialIndex = -1;
  render();
}

// ============================================================
// ЭКЗАМЕН (билеты)
// ============================================================
function renderExamPage() {
  if (!allModulesDone()) {
    app.innerHTML = `<div class="glass content-card"><h2>Экзамен заблокирован</h2><p>Пройдите все модули.</p></div>`;
    return;
  }

  if (examActive && examTicket) {
    renderExamTicket();
  } else {
    // Стартовый экран экзамена
    let html = `
      <div class="glass content-card">
        <h2>Экзамен</h2>
        <p class="subtitle">Случайный билет из пула вопросов. В каждом билете 2–3 вопроса.</p>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-value">${examResults.length}</div><div class="stat-label">Попыток</div></div>
          <div class="stat-card"><div class="stat-value">${examResults.length > 0 ? Math.max(...examResults.map(r => r.score)) : 0}%</div><div class="stat-label">Лучший</div></div>
          <div class="stat-card"><div class="stat-value">${examResults.length > 0 ? Math.round(examResults.reduce((a, r) => a + r.score, 0) / examResults.length) : 0}%</div><div class="stat-label">Средний</div></div>
        </div>
        <div class="actions" style="margin-top:20px;">
          <button class="btn btn-primary" onclick="startExam()">Начать экзамен</button>
          <button class="btn btn-secondary" onclick="showPage('results')">Полные результаты</button>
        </div>
      </div>
    `;
    app.innerHTML = html;
  }
}

function startExam() {
  // Генерируем случайный билет: 2-3 случайных вопроса
  const count = 2 + Math.floor(Math.random() * 2); // 2 или 3
  const shuffledPool = shuffle(examTicketPool);
  const selected = shuffledPool.slice(0, count);
  examTicket = {
    id: Date.now(),
    questions: selected
  };
  examAnswers = selected.map(() => '');
  examActive = true;
  render();
}

function renderExamTicket() {
  let html = `
    <div class="glass content-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
        <button class="btn btn-secondary" style="padding:8px 16px;font-size:0.85rem;" onclick="cancelExam()">← Отменить</button>
        <span class="tag">Билет #${String(examTicket.id).slice(-4)}</span>
      </div>
      <h2>Билет</h2>
      <p class="subtitle">Ответьте развёрнуто на каждый вопрос. Проверка — по ключевым словам.</p>
  `;

  examTicket.questions.forEach((q, i) => {
    html += `
      <div class="question" style="margin-bottom:28px;">
        <h4>${i + 1}. ${q.q}</h4>
        <textarea class="text-answer" id="examAnswer${i}" placeholder="Ваш ответ..." rows="4" 
          oninput="examAnswers[${i}] = this.value">${examAnswers[i] || ''}</textarea>
      </div>
    `;
  });

  html += `
      <div class="actions">
        <button class="btn btn-primary" onclick="submitExam()">Сдать билет</button>
      </div>
    </div>
  `;
  app.innerHTML = html;
}

function cancelExam() {
  examActive = false;
  examTicket = null;
  examAnswers = [];
  render();
}

function submitExam() {
  let totalScore = 0;
  const totalQuestions = examTicket.questions.length;
  const details = [];

  examTicket.questions.forEach((q, i) => {
    const ans = (examAnswers[i] || '').toLowerCase();
    const kws = (q.keywords || []).map(k => k.toLowerCase());
    const matched = kws.filter(k => ans.includes(k));
    const ratio = kws.length > 0 ? matched.length / kws.length : 0;
    const score = Math.round(ratio * 100);
    totalScore += score;
    details.push({ q: q.q, answer: examAnswers[i], matched, total: kws.length, score });
  });

  const finalScore = Math.round(totalScore / totalQuestions);

  examResults.push({
    date: new Date().toISOString(),
    ticketId: examTicket.id,
    score: finalScore,
    total: totalQuestions,
    details
  });
  saveProgress();

  // Показ результата
  let html = `
    <div class="glass content-card">
      <div class="result-box">
        <div class="result-score">${finalScore}%</div>
        <div class="result-text">Билет сдан. Детализация по вопросам:</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px;margin-top:20px;">
  `;

  details.forEach((d, i) => {
    html += `
      <div class="theory-section">
        <h3><span class="num">${i + 1}</span> ${d.q}</h3>
        <p><strong>Ваш ответ:</strong> ${d.answer || '(пусто)'}</p>
        <p><strong>Ключевых слов найдено:</strong> ${d.matched.length} из ${d.total} (${d.score}%)</p>
      </div>
    `;
  });

  html += `</div>
      <div class="actions" style="margin-top:20px;">
        <button class="btn btn-primary" onclick="startExam()">Новый билет</button>
        <button class="btn btn-secondary" onclick="showPage('results')">Полные результаты</button>
      </div>
    </div>
  `;
  app.innerHTML = html;
  examActive = false;
  examTicket = null;
  examAnswers = [];
}

// ============================================================
// ПОЛНЫЕ РЕЗУЛЬТАТЫ
// ============================================================
function renderResultsPage() {
  const totalModules = learningModules.length;
  const doneModules = learningModules.filter(m => moduleProgress[m.id]?.testDone).length;
  const moduleScores = learningModules.map(m => moduleProgress[m.id]?.score || 0).filter(s => s > 0);
  const avgModule = moduleScores.length > 0 ? Math.round(moduleScores.reduce((a, s) => a + s, 0) / moduleScores.length) : 0;
  const avgExam = examResults.length > 0 ? Math.round(examResults.reduce((a, r) => a + r.score, 0) / examResults.length) : 0;
  const bestExam = examResults.length > 0 ? Math.max(...examResults.map(r => r.score)) : 0;

  // Прогноз сдачи
  let prognosis = 'Нет данных';
  let prognosisColor = 'rgba(255,255,255,0.5)';
  if (doneModules === totalModules && examResults.length > 0) {
    const combined = Math.round((avgModule * 0.4 + avgExam * 0.6));
    if (combined >= 80) { prognosis = 'Высокая вероятность сдачи'; prognosisColor = '#34c759'; }
    else if (combined >= 60) { prognosis = 'Средняя вероятность сдачи'; prognosisColor = '#ffcc00'; }
    else { prognosis = 'Низкая вероятность — повторите материал'; prognosisColor = '#ff3b30'; }
  } else if (doneModules === totalModules) {
    prognosis = 'Модули пройдены. Сдайте экзамен для прогноза';
    prognosisColor = '#a8c0ff';
  } else {
    prognosis = `Пройдено модулей: ${doneModules}/${totalModules}. Сначала завершите обучение.`;
  }

  let html = `
    <div class="glass content-card">
      <h2>Полные результаты</h2>
      <p class="subtitle">Статистика обучения и прогноз сдачи экзамена</p>

      <h3 style="margin-top:24px;color:#a8c0ff;">Прогресс модулей</h3>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-value">${doneModules}/${totalModules}</div><div class="stat-label">Модулей пройдено</div></div>
        <div class="stat-card"><div class="stat-value">${avgModule}%</div><div class="stat-label">Средний балл</div></div>
        <div class="stat-card"><div class="stat-value">${moduleScores.length}</div><div class="stat-label">Тестов пройдено</div></div>
      </div>

      <h3 style="margin-top:32px;color:#a8c0ff;">Экзамен</h3>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-value">${examResults.length}</div><div class="stat-label">Попыток</div></div>
        <div class="stat-card"><div class="stat-value">${avgExam}%</div><div class="stat-label">Средний</div></div>
        <div class="stat-card"><div class="stat-value">${bestExam}%</div><div class="stat-label">Лучший</div></div>
      </div>

      <h3 style="margin-top:32px;color:#a8c0ff;">Прогноз сдачи</h3>
      <div class="stat-card" style="margin-top:12px;text-align:left;padding:20px;">
        <div style="font-size:1.1rem;font-weight:600;color:${prognosisColor};">${prognosis}</div>
      </div>
  `;

  // Детализация по модулям
  html += `<h3 style="margin-top:32px;color:#a8c0ff;">Детализация по модулям</h3>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">`;
  learningModules.forEach(m => {
    const p = moduleProgress[m.id] || {};
    html += `
      <div class="module-card ${p.testDone ? 'completed' : ''}">
        <div class="module-info">
          <h4>${m.title}</h4>
          <p>${p.testDone ? `Тест: ${p.score || 0}%` : 'Не пройден'}</p>
        </div>
        <div class="module-badge">${p.testDone ? (p.score || 0) + '%' : '—'}</div>
      </div>
    `;
  });
  html += `</div>`;

  // История экзаменов
  if (examResults.length > 0) {
    html += `<h3 style="margin-top:32px;color:#a8c0ff;">История экзаменов</h3>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">`;
    examResults.slice().reverse().forEach(r => {
      const d = new Date(r.date).toLocaleString('ru-RU');
      html += `
        <div class="module-card">
          <div class="module-info">
            <h4>Билет #${String(r.ticketId).slice(-4)}</h4>
            <p>${d} · ${r.total} вопрос(ов)</p>
          </div>
          <div class="module-badge">${r.score}%</div>
        </div>
      `;
    });
    html += `</div>`;
  }

  html += `<div class="actions" style="margin-top:24px;">
      <button class="btn btn-secondary" onclick="showPage('learning')">← К обучению</button>
      ${allModulesDone() ? `<button class="btn btn-primary" onclick="showPage('exam')">Перейти к экзамену</button>` : ''}
    </div>
  </div>`;
  app.innerHTML = html;
}

// ============================================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================================
loadProgress();
render();