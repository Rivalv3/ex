// ============================================================
// ЛОГИКА ТЕСТОВ
// ============================================================

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let testState = {
  type: null,
  questions: [],
  currentIndex: 0,
  answers: [],
  checked: false,
  startTime: null,
  timerInterval: null,
  timeLimit: 0,
  isModuleTest: false,
  moduleName: null
};

function startTest(type, count) {
  const bank = testBank[type];
  if (!bank) return;

  // Берём ВСЕ вопросы банка (перемешанные), либо count, если передан
  const selected = count ? shuffle(bank).slice(0, Math.min(count, bank.length)) : shuffle(bank);

  testState = {
    type,
    questions: selected,
    currentIndex: 0,
    answers: selected.map(() => type === 'matching' ? [] : (type === 'multiple' ? [] : null)),
    checked: false,
    startTime: Date.now(),
    timerInterval: null,
    timeLimit: selected.length * 30,
    isModuleTest: false,
    moduleName: null
  };

  startTimer();
}

function startModuleTestWithQuestions(questionsByType, moduleName) {
  const type = Object.keys(questionsByType)[0];
  const bank = questionsByType[type];
  if (!bank || bank.length === 0) return;

  const selected = shuffle(bank).slice(0, Math.min(5, bank.length));
  testState = {
    type,
    questions: selected,
    currentIndex: 0,
    answers: selected.map(() => type === 'matching' ? [] : (type === 'multiple' ? [] : null)),
    checked: false,
    startTime: Date.now(),
    timerInterval: null,
    timeLimit: selected.length * 30,
    isModuleTest: true,
    moduleName
  };

  startTimer();
}

function startTimer() {
  clearInterval(testState.timerInterval);
  testState.timerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - testState.startTime) / 1000);
    const remaining = testState.timeLimit - elapsed;
    const timerEl = document.getElementById('testTimer');
    if (timerEl) {
      if (remaining <= 0) {
        clearInterval(testState.timerInterval);
        finishTest(true);
      } else {
        const m = Math.floor(remaining / 60);
        const s = remaining % 60;
        timerEl.textContent = `${m}:${s.toString().padStart(2, '0')}`;
        timerEl.classList.toggle('warning', remaining <= 30);
      }
    }
  }, 1000);
}

function renderTest() {
  const container = document.getElementById('testContent');
  if (!container) return;

  const state = testState;
  const q = state.questions[state.currentIndex];
  const type = state.type;

  let html = `
    <div class="test-header">
      <h3>Вопрос ${state.currentIndex + 1} из ${state.questions.length}</h3>
      <div class="test-timer" id="testTimer">—:—</div>
    </div>
    <div class="question-nav">
  `;

  state.questions.forEach((_, i) => {
    let cls = 'q-dot';
    if (i === state.currentIndex) cls += ' current';
    else if (state.answers[i] !== null && (Array.isArray(state.answers[i]) ? state.answers[i].length > 0 : true)) cls += ' answered';
    html += `<div class="${cls}" onclick="goToQuestion(${i})">${i + 1}</div>`;
  });

  html += `</div><div class="question"><h4>${q.q}</h4>`;

  if (type === 'single') {
    html += `<div class="options">`;
    q.options.forEach((opt, i) => {
      let cls = 'option';
      if (state.checked) {
        if (i === q.correct) cls += ' correct';
        else if (state.answers[state.currentIndex] === i) cls += ' wrong';
      } else if (state.answers[state.currentIndex] === i) {
        cls += ' selected';
      }
      html += `<div class="${cls}" onclick="selectSingle(${i})">
        <div class="marker">${String.fromCharCode(65 + i)}</div>
        <span>${opt}</span>
      </div>`;
    });
    html += `</div>`;
  }

  if (type === 'multiple') {
    html += `<div class="options">`;
    q.options.forEach((opt, i) => {
      const selected = state.answers[state.currentIndex]?.includes(i);
      let cls = 'option';
      if (state.checked) {
        if (q.correct.includes(i)) cls += ' correct';
        else if (selected) cls += ' wrong';
      } else if (selected) {
        cls += ' selected';
      }
      html += `<div class="${cls}" onclick="toggleMultiple(${i})">
        <div class="marker">${selected ? '✓' : ''}</div>
        <span>${opt}</span>
      </div>`;
    });
    html += `</div>`;
  }

  if (type === 'matching') {
    const rights = q.pairs.map(p => p.right);
    html += `<div>`;
    q.pairs.forEach((pair, i) => {
      const val = state.answers[state.currentIndex]?.[i];
      let selCls = 'matching-select';
      if (state.checked) {
        selCls += val === pair.right ? ' correct' : ' wrong';
      }
      html += `<div class="matching-row">
        <div class="matching-item">${pair.left}</div>
        <select class="${selCls}" onchange="selectMatching(${i}, this.value)">
          <option value="">— выберите —</option>
          ${rights.map(r => `<option value="${r}" ${val === r ? 'selected' : ''}>${r}</option>`).join('')}
        </select>
      </div>`;
    });
    html += `</div>`;
  }

  if (type === 'text') {
    const val = state.answers[state.currentIndex] || '';
    let cls = 'text-answer';
    if (state.checked) {
      const isCorrect = q.answers.some(a => a.toLowerCase() === val.toLowerCase().trim());
      cls += isCorrect ? ' correct' : ' wrong';
    }
    html += `<input type="text" class="${cls}" id="textInput" placeholder="Введите ответ..." value="${val}" 
      ${state.checked ? 'disabled' : ''}
      oninput="selectText(this.value)">`;
  }

  html += `</div>`;

  if (state.checked) {
    html += `<div class="example-box"><strong>Пояснение:</strong> ${q.explanation}</div>`;
  }

  html += `<div class="actions">
    <button class="btn btn-secondary" onclick="prevQuestion()" ${state.currentIndex === 0 ? 'disabled' : ''}>← Назад</button>
    ${!state.checked 
      ? `<button class="btn btn-primary" onclick="checkAnswer()">Проверить</button>`
      : `<button class="btn btn-primary" onclick="nextQuestion()">${state.currentIndex === state.questions.length - 1 ? 'Завершить' : 'Далее →'}</button>`
    }
  </div>`;

  container.innerHTML = html;

  const elapsed = Math.floor((Date.now() - state.startTime) / 1000);
  const remaining = state.timeLimit - elapsed;
  if (remaining > 0) {
    const timerEl = document.getElementById('testTimer');
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    if (timerEl) {
      timerEl.textContent = `${m}:${s.toString().padStart(2, '0')}`;
      timerEl.classList.toggle('warning', remaining <= 30);
    }
  }
}

function selectSingle(i) {
  if (testState.checked) return;
  testState.answers[testState.currentIndex] = i;
  renderTest();
}

function toggleMultiple(i) {
  if (testState.checked) return;
  const arr = testState.answers[testState.currentIndex] || [];
  const idx = arr.indexOf(i);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(i);
  testState.answers[testState.currentIndex] = arr;
  renderTest();
}

function selectMatching(i, val) {
  if (testState.checked) return;
  if (!testState.answers[testState.currentIndex]) testState.answers[testState.currentIndex] = [];
  testState.answers[testState.currentIndex][i] = val;
  renderTest();
}

function selectText(val) {
  if (testState.checked) return;
  testState.answers[testState.currentIndex] = val;
}

function checkAnswer() {
  testState.checked = true;
  renderTest();
}

function nextQuestion() {
  if (testState.currentIndex < testState.questions.length - 1) {
    testState.currentIndex++;
    testState.checked = false;
    renderTest();
  } else {
    finishTest();
  }
}

function prevQuestion() {
  if (testState.currentIndex > 0) {
    testState.currentIndex--;
    testState.checked = false;
    renderTest();
  }
}

function goToQuestion(i) {
  if (testState.checked) return;
  testState.currentIndex = i;
  renderTest();
}

function finishTest(timeout = false) {
  clearInterval(testState.timerInterval);

  let correct = 0;
  const total = testState.questions.length;

  testState.questions.forEach((q, i) => {
    const ans = testState.answers[i];
    if (testState.type === 'single') {
      if (ans === q.correct) correct++;
    } else if (testState.type === 'multiple') {
      const a = (ans || []).slice().sort().join(',');
      const c = q.correct.slice().sort().join(',');
      if (a === c) correct++;
    } else if (testState.type === 'matching') {
      const ok = q.pairs.every((p, j) => (ans?.[j] || '') === p.right);
      if (ok) correct++;
    } else if (testState.type === 'text') {
      if (q.answers.some(a => a.toLowerCase() === (ans || '').toLowerCase().trim())) correct++;
    }
  });

  const pct = Math.round((correct / total) * 100);

  if (testState.isModuleTest && currentModuleIndex >= 0) {
    const m = learningModules[currentModuleIndex];
    if (!moduleProgress[m.id]) moduleProgress[m.id] = {};
    moduleProgress[m.id].testDone = true;
    moduleProgress[m.id].score = pct;
    saveProgress();
    updateGlobalProgress();
    updateNavLock();
  }

  const container = document.getElementById('testContent');
  container.innerHTML = `
    <div class="result-box">
      <div class="result-score">${pct}%</div>
      <div class="result-text">
        ${timeout ? 'Время вышло! ' : ''}
        Правильных ответов: ${correct} из ${total}
      </div>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-value">${correct}</div><div class="stat-label">Правильно</div></div>
        <div class="stat-card"><div class="stat-value">${total - correct}</div><div class="stat-label">Ошибок</div></div>
        <div class="stat-card"><div class="stat-value">${pct}%</div><div class="stat-label">Результат</div></div>
      </div>
      <div class="actions" style="justify-content:center;">
        ${testState.isModuleTest 
          ? `<button class="btn btn-primary" onclick="backToModules()">← К модулям</button>
             <button class="btn btn-secondary" onclick="startModuleTest()">Пройти снова</button>`
          : `<button class="btn btn-primary" onclick="restartTest()">Пройти снова</button>
             <button class="btn btn-secondary" onclick="backToTestList()">К выбору теста</button>`
        }
      </div>
    </div>
  `;
}

function restartTest() {
  if (testState.isModuleTest) {
    startModuleTest();
    renderModuleTestContainer();
  } else {
    startTest(testState.type);
    renderTestPage();
  }
}