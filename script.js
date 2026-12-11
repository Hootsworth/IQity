'use strict';

/* ============================================================================
   IQity — Assessment Runner, Warmups, Accessibility & Reporting
   ============================================================================ */

const STORAGE_BEST = 'iqity_best_v3';

const {
  ASSESSMENTS,
  renderMatrixCell,
  clamp,
  WARMUP_RULE,
  DOMAIN_NOTES,
  REFERENCES
} = window.IQITY_BATTERIES;

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const app = $('#app');
const topNav = $('#top-nav');
const confirmModal = $('#confirm-modal');

let selectedAgeBracket = 'none';
let colorBlindMode = false;

const AGE_BRACKETS = [
  { value: 'none', label: 'Prefer not to specify (unadjusted)', offset: 0 },
  { value: '16-24', label: '16–24 years', offset: 0 },
  { value: '25-39', label: '25–39 years', offset: 0 },
  { value: '40-54', label: '40–54 years', offset: 2 },
  { value: '55-69', label: '55–69 years', offset: 4 },
  { value: '70+', label: '70+ years', offset: 6 }
];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isCoarsePointer() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

function effectiveTimer(baseSec) {
  if (!baseSec || baseSec <= 0) return 0;
  if (isCoarsePointer() && baseSec <= 20) return Math.round(baseSec * 1.25 + 3);
  return baseSec;
}

/* ============================================================================
   Psychometric Helpers (Normal CDF Percentile)
   ============================================================================ */

function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}

function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

function iqToPercentile(iq) {
  const z = (iq - 100) / 15;
  const cdf = 0.5 * (1 + erf(z / Math.SQRT2));
  const pct = clamp(1, 99, Math.round(cdf * 100));
  return ordinal(pct);
}

/* ============================================================================
   Timer, Reload Guard & Visibility Tracking
   ============================================================================ */

const activeTimeouts = new Set();
const activeIntervals = new Set();
let runToken = 0;
let activeRun = null;

function scheduleTimeout(fn, ms) {
  const id = setTimeout(() => {
    activeTimeouts.delete(id);
    fn();
  }, ms);
  activeTimeouts.add(id);
  return id;
}

function scheduleInterval(fn, ms) {
  const id = setInterval(fn, ms);
  activeIntervals.add(id);
  return id;
}

function clearAllRunTimers() {
  for (const id of activeTimeouts) clearTimeout(id);
  for (const id of activeIntervals) clearInterval(id);
  activeTimeouts.clear();
  activeIntervals.clear();
}

function onBeforeUnload(e) {
  if (!activeRun) return;
  e.preventDefault();
  e.returnValue = '';
}

function onVisibilityChange() {
  if (activeRun && document.hidden) {
    activeRun.focusSwitches++;
  }
}

function attachRunGuards() {
  window.addEventListener('beforeunload', onBeforeUnload);
  document.addEventListener('visibilitychange', onVisibilityChange);
}

function detachRunGuards() {
  window.removeEventListener('beforeunload', onBeforeUnload);
  document.removeEventListener('visibilitychange', onVisibilityChange);
}

/* ============================================================================
   Safari Fallback for <dialog closedby="any"> & Confirm Helper
   ============================================================================ */

if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of $$('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close('');
    });
  }
}

let confirmResolve = null;

confirmModal.addEventListener('close', () => {
  const val = confirmModal.returnValue;
  confirmModal.returnValue = '';
  if (confirmResolve) {
    const res = confirmResolve;
    confirmResolve = null;
    res(val === 'confirm');
  }
});

function askConfirm(title, message, okLabel = 'Exit') {
  $('#confirm-modal-title').textContent = title;
  $('#confirm-modal-message').textContent = message;
  $('#confirm-modal-ok').textContent = okLabel;
  confirmModal.returnValue = '';
  confirmModal.showModal();
  return new Promise((resolve) => {
    confirmResolve = resolve;
  });
}

/* ============================================================================
   Best Score Cache (for [x] row marker only)
   ============================================================================ */

function loadBestMap() {
  try {
    const raw = localStorage.getItem(STORAGE_BEST);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveBestScore(quizId, scoreValue, label) {
  const map = loadBestMap();
  const prev = map[quizId];
  if (!prev || scoreValue >= prev.scoreValue) {
    map[quizId] = { scoreValue, label };
    try {
      localStorage.setItem(STORAGE_BEST, JSON.stringify(map));
    } catch {
      /* ignore storage quota */
    }
  }
}

/* ============================================================================
   ASCII Wordmark & Navigation
   ============================================================================ */

const ASCII_WORDMARK = [
  '██╗ ██████╗ ██╗████████╗██╗   ██╗',
  '██║██╔═══██╗██║╚══██╔══╝╚██╗ ██╔╝',
  '██║██║   ██║██║   ██║    ╚████╔╝ ',
  '██║██║▄▄ ██║██║   ██║     ╚██╔╝  ',
  '██║╚██████╔╝██║   ██║      ██║   ',
  '╚═╝ ╚══▀▀═╝ ╚═╝   ╚═╝      ╚═╝   '
].join('\n');

function renderNav(mode, titleText = '') {
  if (mode === 'dashboard') {
    topNav.innerHTML = `
      <div class="nav-inner">
        <a href="#top" class="nav-brand" id="nav-home">
          <span class="nav-brand-label">IQity</span>
        </a>
        <button type="button" class="btn btn-primary btn-sm" id="nav-start-full">Start Full Battery</button>
      </div>
    `;
    $('#nav-home').onclick = (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0 });
    };
    $('#nav-start-full').onclick = () => showReadiness('full-cognitive');
  } else if (mode === 'readiness') {
    topNav.innerHTML = `
      <div class="nav-inner">
        <span class="body-strong">${esc(titleText)}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="nav-back">Back</button>
      </div>
    `;
    $('#nav-back').onclick = renderDashboard;
  } else {
    topNav.innerHTML = `
      <div class="nav-inner">
        <span class="body-strong">${esc(titleText)}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="nav-exit">Exit</button>
      </div>
    `;
    $('#nav-exit').onclick = requestExit;
  }
}

/* ============================================================================
   Dashboard View
   ============================================================================ */

function renderDashboard() {
  clearAllRunTimers();
  detachRunGuards();
  runToken++;
  activeRun = null;
  renderNav('dashboard');
  window.scrollTo({ top: 0 });

  const bestMap = loadBestMap();

  app.innerHTML = `
    <div class="container" id="top">
      <section class="hero-tui" aria-label="IQity terminal header">
        <pre class="ascii-wordmark" aria-label="IQity">${ASCII_WORDMARK}</pre>
        <div class="tui-prompt-row">
          <span class="tui-prompt-left">
            <span class="tui-pipe">|</span>
            <span>iqity</span>
            <span class="tui-token">${ASSESSMENTS.length} cognitive assessments</span>
          </span>
          <span class="tui-token">[ready]</span>
        </div>
        <div class="tui-hints">
          <span><kbd>click</kbd> select battery</span>
          <span><kbd>1-6</kbd> / <kbd>A-F</kbd> option keys</span>
        </div>
      </section>

      <section class="section-block" aria-labelledby="assessments-heading">
        <div class="section-header">
          <h1 id="assessments-heading" class="heading-md">Assessments</h1>
          <span class="caption-md mute tabular">${ASSESSMENTS.length}</span>
        </div>
        <div class="quiz-list">
          ${ASSESSMENTS.map((q) => {
            const best = bestMap[q.id];
            const marker = best ? '[x]' : '[+]';
            return `
              <div class="quiz-row">
                <div class="quiz-row-main">
                  <span class="quiz-marker ${best ? 'quiz-marker--done' : ''}" aria-hidden="true">${marker}</span>
                  <div class="quiz-row-copy">
                    <span class="quiz-title">${esc(q.title)}</span>
                    <span class="quiz-meta">${esc(q.meta)}</span>
                  </div>
                </div>
                <div class="quiz-row-actions">
                  ${best ? `<span class="quiz-best tabular">${esc(best.label)}</span>` : ''}
                  <button type="button" class="btn btn-primary btn-sm" data-start="${esc(q.id)}">Start</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <footer class="footer-section">
        <div class="footer-top">
          <span>IQity · 100% local in browser — no data uploaded</span>
          <span class="tabular">${ASSESSMENTS.length} assessments</span>
        </div>
        <details class="ref-details">
          <summary class="ref-summary">References &amp; Disclaimer</summary>
          <div class="ref-list">
            <p><strong>Disclaimer:</strong> Scores are unproctored educational estimates for self-reflection, not clinical or diagnostic evaluations.</p>
            ${REFERENCES.map((r) => `<p>${esc(r)}</p>`).join('')}
          </div>
        </details>
      </footer>
    </div>
  `;

  $$('[data-start]', app).forEach((btn) => {
    btn.onclick = () => showReadiness(btn.dataset.start);
  });
}

/* ============================================================================
   Pre-Test Readiness Screen
   ============================================================================ */

function showReadiness(quizId) {
  const quiz = ASSESSMENTS.find((q) => q.id === quizId);
  if (!quiz) return;

  clearAllRunTimers();
  detachRunGuards();
  activeRun = null;
  renderNav('readiness', quiz.title);
  window.scrollTo({ top: 0 });

  const coarse = isCoarsePointer();

  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        <p class="caption-md mute">Pre-test readiness</p>
        <h1 class="display-xl" style="margin-top:4px;">${esc(quiz.title)}</h1>
        <p class="caption-md mute" style="margin-top:4px;">${esc(quiz.meta)}</p>

        <div class="readiness-list">
          <div class="readiness-item"><span>[+]</span><span>Choose a quiet setting; avoid external notes or calculators.</span></div>
          <div class="readiness-item"><span>[+]</span><span>Untimed 1-item warmups precede unfamiliar task formats.</span></div>
          <div class="readiness-item"><span>[+]</span><span>All responses and scores remain 100% local in your browser.</span></div>
          ${coarse ? '<div class="readiness-item"><span>[+]</span><span>Touchscreen pacing buffer enabled for rapid timed items.</span></div>' : ''}
        </div>

        ${quiz.scoringMode === 'iq' ? `
          <div class="form-row">
            <label for="age-select" class="caption-md mute">Age group (optional reference adjustment)</label>
            <select id="age-select" class="select-input">
              ${AGE_BRACKETS.map((b) => `<option value="${esc(b.value)}" ${selectedAgeBracket === b.value ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}
            </select>
          </div>
        ` : ''}

        ${quiz.hasStroop ? `
          <label class="check-row">
            <input type="checkbox" id="cb-toggle" ${colorBlindMode ? 'checked' : ''}>
            <span>Color-blind safe mode (Shape-Word Stroop instead of color ink)</span>
          </label>
        ` : ''}

        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="ready-begin">Begin</button>
          <button type="button" class="btn btn-secondary" id="ready-cancel">Back</button>
        </div>
      </div>
    </div>
  `;

  const ageSel = $('#age-select');
  if (ageSel) {
    ageSel.onchange = (e) => {
      selectedAgeBracket = e.target.value;
    };
  }

  const cbToggle = $('#cb-toggle');
  if (cbToggle) {
    cbToggle.onchange = (e) => {
      colorBlindMode = Boolean(e.target.checked);
    };
  }

  $('#ready-begin').onclick = () => startQuiz(quiz.id);
  $('#ready-cancel').onclick = renderDashboard;
}

/* ============================================================================
   Quiz Runner & Warmups
   ============================================================================ */

function isStudyItem(it) {
  return it.type === 'study-words' || it.type === 'study-pairs';
}

function startQuiz(quizId) {
  const quiz = ASSESSMENTS.find((q) => q.id === quizId);
  if (!quiz) return;
  clearAllRunTimers();
  runToken++;

  const items = quiz.buildItems();
  const scoredTotal = items.filter((it) => !isStudyItem(it)).length;

  activeRun = {
    quiz,
    items,
    scoredTotal,
    idx: 0,
    scoredDone: 0,
    results: new Array(items.length),
    seenWarmups: new Set(),
    focusSwitches: 0,
    ageBracket: selectedAgeBracket,
    itemStartMs: performance.now(),
    t0: Date.now(),
    token: runToken
  };

  attachRunGuards();
  renderNav('runner', quiz.title);
  window.scrollTo({ top: 0 });
  showSectionOrItem(true);
}

async function requestExit() {
  const ok = await askConfirm(
    'Exit assessment?',
    'Current progress in this session will be discarded.',
    'Exit'
  );
  if (ok) renderDashboard();
}

function showSectionOrItem(isFirst) {
  const { items, idx, seenWarmups } = activeRun;
  const item = items[idx];

  if (isStudyItem(item)) {
    showCurrentItem();
    return;
  }

  let prevScored = null;
  for (let i = idx - 1; i >= 0; i--) {
    if (!isStudyItem(items[i])) {
      prevScored = items[i];
      break;
    }
  }

  const sectionChanged = isFirst || !prevScored || prevScored.secName !== item.secName;
  if (sectionChanged) {
    const sections = [];
    for (const it of items) {
      if (!isStudyItem(it) && !sections.includes(it.secName)) sections.push(it.secName);
    }
    const part = sections.indexOf(item.secName) + 1;
    const warmupFormats = ['mx', 'stroop', 'digit', 'grid'];
    const needsWarmup = warmupFormats.includes(item.type) && !seenWarmups.has(item.type);

    app.innerHTML = `
      <div class="runner-wrap">
        <div class="runner-card">
          <p class="caption-md mute tabular">Part ${part} of ${sections.length}</p>
          <h1 class="display-xl" style="margin-top:4px;">${esc(item.secName)}</h1>
          <p class="body-md body-color" style="margin-top:12px;">${esc(item.secDesc)}</p>
          <div class="runner-footer">
            <button type="button" class="btn btn-primary" id="sec-start">${needsWarmup ? 'Practice sample' : 'Start'}</button>
          </div>
        </div>
      </div>
    `;
    $('#sec-start').onclick = () => {
      if (needsWarmup) {
        seenWarmups.add(item.type);
        renderWarmup(item.type);
      } else {
        showCurrentItem();
      }
    };
  } else {
    showCurrentItem();
  }
}

/* ============================================================================
   Untimed 1-Item Practice Warmups
   ============================================================================ */

function renderWarmup(type) {
  if (type === 'mx') renderMatrixWarmup();
  else if (type === 'stroop') renderStroopWarmup();
  else if (type === 'digit') renderDigitWarmup();
  else if (type === 'grid') renderGridWarmup();
  else showCurrentItem();
}

function renderMatrixWarmup() {
  const ans = WARMUP_RULE(2, 2);
  const opts = [
    ans,
    { s: 0, n: 3, f: 0, z: 1 },
    { s: 2, n: 2, f: 0, z: 1 }
  ];
  let g = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      g += r === 2 && c === 2 ? '<div>?</div>' : `<div>${renderMatrixCell(WARMUP_RULE(r, c))}</div>`;
    }
  }
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        <span class="warmup-tag">[PRACTICE · UNTIMED]</span>
        <p class="body-md" style="margin-bottom:16px;">Each row keeps one shape; each column increases count 1 → 2 → 3. Try selecting the missing tile.</p>
        <div class="mx">${g}</div>
        <div class="ox">
          ${opts.map((o, i) => `
            <button type="button" class="opt" data-wi="${i}" aria-label="Sample ${'ABC'[i]}">${renderMatrixCell(o)}</button>
          `).join('')}
        </div>
        <div id="w-fb" class="warmup-feedback" hidden></div>
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="w-go" disabled>Start timed section</button>
          <button type="button" class="btn btn-secondary" id="w-skip">Skip warmup</button>
        </div>
      </div>
    </div>
  `;
  $$('[data-wi]', app).forEach((b) => {
    b.onclick = () => {
      const ok = Number(b.dataset.wi) === 0;
      const fb = $('#w-fb');
      fb.textContent = ok
        ? 'Correct — row 3 uses triangles and column 3 has 3 shapes.'
        : 'Row 3 uses triangles and column 3 increases count to 3 (option A).';
      fb.hidden = false;
      $('#w-go').disabled = false;
    };
  });
  $('#w-go').onclick = showCurrentItem;
  $('#w-skip').onclick = showCurrentItem;
}

function renderStroopShapeSvg(shape) {
  let el = '';
  if (shape === 'CIRCLE') el = '<circle cx="50" cy="50" r="42"/>';
  else if (shape === 'SQUARE') el = '<rect x="10" y="10" width="80" height="80"/>';
  else if (shape === 'TRIANGLE') el = '<polygon points="50,8 92,88 8,88"/>';
  else el = '<polygon points="50,6 94,50 50,94 6,50"/>';
  return `<svg class="stroop-shape-svg" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3">${el}</g></svg>`;
}

function renderStroopWarmup() {
  const choices = colorBlindMode ? ['SQUARE', 'CIRCLE', 'TRIANGLE', 'DIAMOND'] : ['RED', 'BLUE', 'GREEN', 'AMBER'];
  const correctIdx = 0;

  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        <span class="warmup-tag">[PRACTICE · UNTIMED]</span>
        <div class="tui-stage">
          ${colorBlindMode ? `
            <p class="stroop-target">Select the OUTER SHAPE (ignore the word inside):</p>
            <div class="stroop-shape-wrap">
              ${renderStroopShapeSvg('SQUARE')}
              <span class="stroop-shape-word">CIRCLE</span>
            </div>
          ` : `
            <p class="stroop-target">Select the INK COLOR (ignore the written word):</p>
            <div class="stroop-word" style="color:#ff3b30;">BLUE</div>
          `}
          <button type="button" class="tui-toggle-btn" id="w-cb-switch">
            ${colorBlindMode ? 'Switch to Color-Ink mode' : 'Switch to Color-Blind Shape-Word mode'}
          </button>
        </div>
        <div class="opts">
          ${choices.map((c, i) => `
            <button type="button" class="opt" data-wi="${i}">
              <span class="opt-key">[${'ABCD'[i]}]</span>
              <span>${esc(c)}</span>
            </button>
          `).join('')}
        </div>
        <div id="w-fb" class="warmup-feedback" hidden></div>
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="w-go" disabled>Start timed section</button>
          <button type="button" class="btn btn-secondary" id="w-skip">Skip warmup</button>
        </div>
      </div>
    </div>
  `;

  $('#w-cb-switch').onclick = () => {
    colorBlindMode = !colorBlindMode;
    renderStroopWarmup();
  };

  $$('[data-wi]', app).forEach((b) => {
    b.onclick = () => {
      const ok = Number(b.dataset.wi) === correctIdx;
      const fb = $('#w-fb');
      fb.textContent = colorBlindMode
        ? (ok ? 'Correct — the outer shape is SQUARE even though the text reads CIRCLE.' : 'Look at the outer frame (SQUARE), ignoring the inner word.')
        : (ok ? 'Correct — the ink color is RED even though the word reads BLUE.' : 'Read the prompt rule carefully (INK COLOR = RED).');
      fb.hidden = false;
      $('#w-go').disabled = false;
    };
  });

  $('#w-go').onclick = showCurrentItem;
  $('#w-skip').onclick = showCurrentItem;
}

function renderDigitWarmup() {
  const token = activeRun.token;
  const sample = '381';
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        <span class="warmup-tag">[PRACTICE · UNTIMED]</span>
        <p class="question-prompt">Watch 3 digits flash, then type them back in the same order.</p>
        <div class="tui-stage">
          <div class="digit-big" id="w-digit">&nbsp;</div>
        </div>
        <div id="w-digit-form" hidden>
          <input class="num-input" id="w-digit-in" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Sample digits">
          <div class="runner-footer">
            <button type="button" class="btn btn-primary" id="w-digit-check">Check sample</button>
          </div>
        </div>
        <div id="w-fb" class="warmup-feedback" hidden></div>
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="w-go" disabled>Start section</button>
          <button type="button" class="btn btn-secondary" id="w-skip">Skip warmup</button>
        </div>
      </div>
    </div>
  `;

  let i = 0;
  function step() {
    if (!activeRun || activeRun.token !== token) return;
    const d = $('#w-digit');
    if (!d) return;
    if (i < sample.length) {
      d.textContent = sample[i++];
      scheduleTimeout(() => {
        if (!activeRun || activeRun.token !== token) return;
        const d2 = $('#w-digit');
        if (d2) d2.innerHTML = '&nbsp;';
        scheduleTimeout(step, 200);
      }, 600);
    } else {
      const form = $('#w-digit-form');
      if (form) form.hidden = false;
      $('#w-digit-in')?.focus();
    }
  }

  scheduleTimeout(step, 450);

  $('#w-digit-check').onclick = () => {
    const val = $('#w-digit-in').value.replace(/\D/g, '');
    const fb = $('#w-fb');
    fb.textContent = val === sample
      ? 'Correct — you are ready for the timed digit sequence.'
      : `The sample digits were ${sample}.`;
    fb.hidden = false;
    $('#w-go').disabled = false;
  };
  $('#w-go').onclick = () => {
    clearAllRunTimers();
    showCurrentItem();
  };
  $('#w-skip').onclick = () => {
    clearAllRunTimers();
    showCurrentItem();
  };
}

function renderGridWarmup() {
  const token = activeRun.token;
  const sampleCells = [7, 12, 17];
  const cells = [...Array(25).keys()];

  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        <span class="warmup-tag">[PRACTICE · UNTIMED]</span>
        <p class="question-prompt" id="w-gq">Watch 3 squares flash on the 5×5 board.</p>
        <div class="spatial-grid" id="w-sg">
          ${cells.map((c) => `<button type="button" data-c="${c}" disabled aria-label="Sample square ${c + 1}"></button>`).join('')}
        </div>
        <div id="w-fb" class="warmup-feedback" hidden></div>
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="w-check" disabled>Check sample</button>
          <button type="button" class="btn btn-primary" id="w-go" hidden>Start section</button>
          <button type="button" class="btn btn-secondary" id="w-skip">Skip warmup</button>
        </div>
      </div>
    </div>
  `;

  const bs = $$('#w-sg button');
  const sel = new Set();

  scheduleTimeout(() => {
    if (!activeRun || activeRun.token !== token) return;
    sampleCells.forEach((c) => bs[c]?.classList.add('on'));
    scheduleTimeout(() => {
      if (!activeRun || activeRun.token !== token) return;
      bs.forEach((b) => {
        b.classList.remove('on');
        b.disabled = false;
      });
      const gq = $('#w-gq');
      const chk = $('#w-check');
      if (gq) gq.textContent = 'Tap (or use Arrow keys + Space) to select the 3 squares.';
      if (chk) chk.disabled = false;
    }, 1500);
  }, 450);

  bs.forEach((b) => {
    b.onclick = () => {
      const c = Number(b.dataset.c);
      if (sel.has(c)) sel.delete(c);
      else sel.add(c);
      b.classList.toggle('on');
    };
  });

  $('#w-check').onclick = () => {
    const ok = sel.size === sampleCells.length && sampleCells.every((c) => sel.has(c));
    const fb = $('#w-fb');
    fb.textContent = ok
      ? 'Correct — you are ready for the spatial memory section.'
      : 'Those 3 squares formed the center column. You are ready to begin.';
    fb.hidden = false;
    $('#w-check').hidden = true;
    $('#w-go').hidden = false;
  };
  $('#w-go').onclick = () => {
    clearAllRunTimers();
    showCurrentItem();
  };
  $('#w-skip').onclick = () => {
    clearAllRunTimers();
    showCurrentItem();
  };
}

/* ============================================================================
   Scored Item Rendering
   ============================================================================ */

function runnerHeader(item, t) {
  const { scoredDone, scoredTotal } = activeRun;
  const pct = scoredTotal > 0 ? (scoredDone / scoredTotal) * 100 : 0;
  return `
    <div class="runner-top">
      <span>${esc(item.secName)}</span>
      <span class="tabular">${scoredDone + 1} / ${scoredTotal}</span>
    </div>
    <div class="rule-track"><div class="rule-fill" style="width:${pct}%"></div></div>
    ${t > 0 ? `
      <div class="timer-row">
        <div class="timer-track"><div class="timer-fill" id="tb"></div></div>
        <span class="timer-text tabular" id="tsec">${t}s</span>
      </div>
    ` : '<div style="margin-bottom:20px;"></div>'}
  `;
}

function startItemTimer(seconds, onExpire) {
  if (!seconds || seconds <= 0) return;
  const token = activeRun.token;
  const start = Date.now();
  scheduleInterval(() => {
    if (!activeRun || activeRun.token !== token) return;
    const left = Math.max(0, seconds - (Date.now() - start) / 1000);
    const bar = $('#tb');
    const sec = $('#tsec');
    if (bar) bar.style.width = `${(left / seconds) * 100}%`;
    if (sec) sec.textContent = `${Math.ceil(left)}s`;
    if (left <= 0) {
      clearAllRunTimers();
      onExpire();
    }
  }, 100);
}

function advanceStudy() {
  if (!activeRun) return;
  clearAllRunTimers();
  activeRun.idx++;
  if (activeRun.idx >= activeRun.items.length) renderResults();
  else showSectionOrItem(true);
}

function completeItem(ok, timedOut = false) {
  if (!activeRun) return;
  clearAllRunTimers();
  const elapsedMs = Math.max(0, Math.round(performance.now() - activeRun.itemStartMs));
  activeRun.results[activeRun.idx] = {
    ok: Boolean(ok),
    ms: elapsedMs,
    timedOut: Boolean(timedOut)
  };
  activeRun.scoredDone++;
  activeRun.idx++;
  if (activeRun.idx >= activeRun.items.length) renderResults();
  else showSectionOrItem(false);
}

function showCurrentItem() {
  const item = activeRun.items[activeRun.idx];
  if (item.type === 'study-words') renderStudyWords(item);
  else if (item.type === 'study-pairs') renderStudyPairs(item);
  else if (item.type === 'mc') renderMc(item);
  else if (item.type === 'mx') renderMatrix(item);
  else if (item.type === 'digit') renderDigit(item);
  else if (item.type === 'grid') renderGrid(item);
  else if (item.type === 'stroop') renderStroop(item);
}

function renderStudyWords(item) {
  let s = item.waitSec || 30;
  const token = activeRun.token;
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        <p class="caption-md mute">${esc(item.secName)}</p>
        <h2 class="display-xl" style="margin-top:4px;">Memorize these ${item.words.length} words</h2>
        <div class="words">
          ${item.words.map((w) => `<div class="study-cell"><span>${esc(w)}</span></div>`).join('')}
        </div>
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="study-next" disabled>Continue (<span id="study-s">${s}</span>s)</button>
        </div>
      </div>
    </div>
  `;
  scheduleInterval(() => {
    if (!activeRun || activeRun.token !== token) return;
    s--;
    const el = $('#study-s');
    if (el) el.textContent = String(Math.max(0, s));
    if (s <= 0) {
      clearAllRunTimers();
      const btn = $('#study-next');
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Continue';
      }
    }
  }, 1000);
  $('#study-next').onclick = advanceStudy;
}

function renderStudyPairs(item) {
  let s = item.waitSec || 24;
  const token = activeRun.token;
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        <p class="caption-md mute">${esc(item.secName)}</p>
        <h2 class="display-xl" style="margin-top:4px;">Memorize these ${item.pairs.length} pairs</h2>
        <div class="pair-grid">
          ${item.pairs.map(([w, n]) => `<div class="study-cell"><span>${esc(w)}</span><span class="tabular mute">${esc(n)}</span></div>`).join('')}
        </div>
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="study-next" disabled>Continue (<span id="study-s">${s}</span>s)</button>
        </div>
      </div>
    </div>
  `;
  scheduleInterval(() => {
    if (!activeRun || activeRun.token !== token) return;
    s--;
    const el = $('#study-s');
    if (el) el.textContent = String(Math.max(0, s));
    if (s <= 0) {
      clearAllRunTimers();
      const btn = $('#study-next');
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Continue';
      }
    }
  }, 1000);
  $('#study-next').onclick = advanceStudy;
}

function renderMc(item) {
  const t = effectiveTimer(item.t);
  activeRun.itemStartMs = performance.now();
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, t)}
        <p class="question-prompt">${esc(item.q)}</p>
        <div class="opts">
          ${item.o.map((opt, i) => `
            <button type="button" class="opt" data-i="${i}">
              <span class="opt-key">[${'ABCDEF'[i]}]</span>
              <span>${esc(opt)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
  $$('.opt', app).forEach((b) => {
    b.onclick = () => completeItem(Number(b.dataset.i) === item.a, false);
  });
  startItemTimer(t, () => completeItem(false, true));
}

function renderMatrix(item) {
  const t = effectiveTimer(item.t);
  activeRun.itemStartMs = performance.now();
  let g = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      g += r === 2 && c === 2 ? '<div>?</div>' : `<div>${renderMatrixCell(item.f(r, c))}</div>`;
    }
  }
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, t)}
        <div class="mx">${g}</div>
        <div class="ox">
          ${item.o.map((o, i) => `
            <button type="button" class="opt" data-i="${i}" aria-label="Option ${'ABCDEF'[i]}">${renderMatrixCell(o)}</button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
  $$('.opt', app).forEach((b) => {
    b.onclick = () => completeItem(Number(b.dataset.i) === item.a, false);
  });
  startItemTimer(t, () => completeItem(false, true));
}

function renderStroop(item, overrideSec = null) {
  const t = overrideSec !== null ? overrideSec : effectiveTimer(item.t);
  if (overrideSec === null) activeRun.itemStartMs = performance.now();
  const renderedAt = Date.now();

  const opts = colorBlindMode ? item.shapeO : item.o;
  const correctIdx = colorBlindMode ? item.shapeA : item.a;
  const promptText = colorBlindMode
    ? (item.ask === 'TARGET'
        ? 'Select the OUTER SHAPE (ignore the word inside):'
        : 'Select the WRITTEN WORD (ignore the outer shape):')
    : (item.ask === 'TARGET'
        ? 'Select the INK COLOR (ignore the written word):'
        : 'Select the WRITTEN WORD (ignore the ink color):');

  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, t)}
        <div class="tui-stage">
          ${colorBlindMode ? `
            <p class="stroop-target">${esc(promptText)}</p>
            <div class="stroop-shape-wrap">
              ${renderStroopShapeSvg(item.shape)}
              <span class="stroop-shape-word">${esc(item.shapeWord)}</span>
            </div>
          ` : `
            <p class="stroop-target">${esc(promptText)}</p>
            <div class="stroop-word" style="color:${item.inkColor};">${esc(item.word)}</div>
          `}
          <button type="button" class="tui-toggle-btn" id="stroop-mode-btn">
            ${colorBlindMode ? 'Switch to Color-Ink' : 'Color-blind safe mode'}
          </button>
        </div>
        <div class="opts">
          ${opts.map((opt, i) => `
            <button type="button" class="opt" data-i="${i}">
              <span class="opt-key">[${'ABCDEF'[i]}]</span>
              <span>${esc(opt)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  $('#stroop-mode-btn').onclick = () => {
    clearAllRunTimers();
    colorBlindMode = !colorBlindMode;
    const elapsed = (Date.now() - renderedAt) / 1000;
    const rem = Math.max(2, Math.ceil(t - elapsed));
    renderStroop(item, rem);
  };

  $$('.opt', app).forEach((b) => {
    b.onclick = () => completeItem(Number(b.dataset.i) === correctIdx, false);
  });
  startItemTimer(t, () => completeItem(false, true));
}

function renderDigit(item) {
  const n = item.s.length;
  const token = activeRun.token;
  const prompt = item.rev ? 'Type the digits in reverse order.' : 'Type the digits in the same order.';

  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, 0)}
        <p class="question-prompt">${esc(prompt)}</p>
        <div class="tui-stage">
          <div class="digit-big" id="digit-d">&nbsp;</div>
          <p class="caption-md" style="color:var(--ash);">${n} digits</p>
        </div>
      </div>
    </div>
  `;

  let i = 0;
  function nextDigit() {
    if (!activeRun || activeRun.token !== token) return;
    const d = $('#digit-d');
    if (!d) return;
    if (i < n) {
      d.textContent = item.s[i++];
      scheduleTimeout(() => {
        if (!activeRun || activeRun.token !== token) return;
        const d2 = $('#digit-d');
        if (d2) d2.innerHTML = '&nbsp;';
        scheduleTimeout(nextDigit, 250);
      }, 750);
    } else {
      askDigits();
    }
  }

  function askDigits() {
    if (!activeRun || activeRun.token !== token) return;
    const card = $('.runner-card');
    if (!card) return;
    activeRun.itemStartMs = performance.now();
    card.innerHTML = `
      ${runnerHeader(item, 0)}
      <p class="question-prompt">${esc(prompt)}</p>
      <input class="num-input" id="digit-in" inputmode="numeric" autocomplete="off" maxlength="${n}" aria-label="Digits">
      <div class="runner-footer">
        <button type="button" class="btn btn-primary" id="digit-ok">Submit</button>
      </div>
    `;
    const inp = $('#digit-in');
    const submit = () => {
      const val = inp.value.replace(/\D/g, '');
      const exp = item.rev ? [...item.s].reverse().join('') : item.s;
      completeItem(val === exp, false);
    };
    $('#digit-ok').onclick = submit;
    inp.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        submit();
      }
    };
    inp.focus();
  }

  scheduleTimeout(nextDigit, 800);
}

function renderGrid(item) {
  const token = activeRun.token;
  const cells = [...Array(25).keys()];

  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, 0)}
        <p class="question-prompt" id="gq">Watch the pattern.</p>
        <div class="spatial-grid" id="sg">
          ${cells.map((c) => `<button type="button" data-c="${c}" disabled aria-label="Square ${c + 1}"></button>`).join('')}
        </div>
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="g-ok" disabled>Check</button>
        </div>
      </div>
    </div>
  `;

  const bs = $$('#sg button');
  const sel = new Set();

  scheduleTimeout(() => {
    if (!activeRun || activeRun.token !== token) return;
    item.cells.forEach((c) => bs[c]?.classList.add('on'));
    scheduleTimeout(() => {
      if (!activeRun || activeRun.token !== token) return;
      activeRun.itemStartMs = performance.now();
      bs.forEach((b) => {
        b.classList.remove('on');
        b.disabled = false;
      });
      const gq = $('#gq');
      const ok = $('#g-ok');
      if (gq) gq.textContent = `Tap the ${item.cells.length} squares that lit up.`;
      if (ok) ok.disabled = false;
    }, item.ms);
  }, 900);

  bs.forEach((b) => {
    b.onclick = () => {
      const c = Number(b.dataset.c);
      if (sel.has(c)) sel.delete(c);
      else sel.add(c);
      b.classList.toggle('on');
    };
  });

  $('#g-ok').onclick = () => {
    completeItem(sel.size === item.cells.length && item.cells.every((c) => sel.has(c)), false);
  };
}

/* ============================================================================
   Keyboard Shortcuts (1-6, A-F, Arrow Keys on 5x5 Spatial Grid)
   ============================================================================ */

document.addEventListener('keydown', (e) => {
  if (!activeRun || confirmModal.open) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    const gridBtns = $$('.spatial-grid button:not(:disabled)', app);
    if (gridBtns.length === 25) {
      const curIdx = gridBtns.indexOf(document.activeElement);
      let nextIdx = curIdx === -1 ? 0 : curIdx;
      if (e.key === 'ArrowRight') nextIdx = (nextIdx + 1) % 25;
      else if (e.key === 'ArrowLeft') nextIdx = (nextIdx + 24) % 25;
      else if (e.key === 'ArrowDown') nextIdx = (nextIdx + 5) % 25;
      else if (e.key === 'ArrowUp') nextIdx = (nextIdx + 20) % 25;
      e.preventDefault();
      gridBtns[nextIdx].focus();
      return;
    }
  }

  const btns = $$('.opt', app);
  if (!btns.length) return;

  const num = Number(e.key);
  if (num >= 1 && num <= 6 && btns[num - 1]) {
    btns[num - 1].click();
    return;
  }
  const letterIdx = 'abcdef'.indexOf(e.key.toLowerCase());
  if (letterIdx >= 0 && btns[letterIdx]) {
    btns[letterIdx].click();
  }
});

/* ============================================================================
   Results View (Percentiles, Speed/Accuracy Insights, Copy & Print)
   ============================================================================ */

const W = (k) => 1 + 0.25 * (k || 0);

function renderResults() {
  const { quiz, items, results, scoredTotal, t0, focusSwitches, ageBracket } = activeRun;
  clearAllRunTimers();
  detachRunGuards();
  activeRun = null;

  const secMap = new Map();
  let tot = 0;
  let max = 0;
  let correct = 0;
  let totalMs = 0;
  let timeouts = 0;

  items.forEach((it, i) => {
    if (isStudyItem(it)) return;
    const r = results[i] || { ok: false, ms: 0, timedOut: false };
    const w = W(it.k);
    max += w;
    totalMs += r.ms || 0;
    if (r.timedOut) timeouts++;
    if (r.ok) {
      tot += w;
      correct++;
    }
    if (!secMap.has(it.secName)) secMap.set(it.secName, { earned: 0, max: 0, msSum: 0, count: 0 });
    const entry = secMap.get(it.secName);
    entry.max += w;
    entry.msSum += r.ms || 0;
    entry.count++;
    if (r.ok) entry.earned += w;
  });

  const p = max > 0 ? tot / max : 0;
  const mins = Math.max(1, Math.round((Date.now() - t0) / 60000));
  const secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
  const dur = secs < 60 ? `${secs}s` : `${mins} min`;
  const avgSecAll = scoredTotal > 0 ? (totalMs / scoredTotal / 1000).toFixed(1) : '0.0';

  const ageInfo = AGE_BRACKETS.find((b) => b.value === ageBracket) || AGE_BRACKETS[0];

  let readout;
  let band;
  let summary;
  let scoreNumeric;
  let percentileText = '';

  if (quiz.scoringMode === 'iq') {
    const rawIq = 100 + (15 * (p - 0.5)) / 0.17 + ageInfo.offset;
    scoreNumeric = Math.round(clamp(55, 145, rawIq));
    readout = String(scoreNumeric);
    percentileText = iqToPercentile(scoreNumeric);
    band =
      scoreNumeric >= 130
        ? 'Very superior range'
        : scoreNumeric >= 120
          ? 'Superior range'
          : scoreNumeric >= 110
            ? 'High average'
            : scoreNumeric >= 90
              ? 'Average'
              : scoreNumeric >= 80
                ? 'Low average'
                : 'Below average';
    const ageTag = ageInfo.value !== 'none' ? ` · Age ${ageInfo.value}` : '';
    summary = `≈ ${percentileText} percentile · Range ${scoreNumeric - 8}–${scoreNumeric + 8}${ageTag} · ${correct} of ${scoredTotal} correct · ${dur}`;
    saveBestScore(quiz.id, scoreNumeric, `${scoreNumeric} IQ`);
  } else {
    scoreNumeric = Math.round((correct / scoredTotal) * 100);
    readout = `${scoreNumeric}%`;
    band =
      scoreNumeric >= 90
        ? 'Distinction'
        : scoreNumeric >= 75
          ? 'Proficient'
          : scoreNumeric >= 60
            ? 'Competent'
            : 'Developing';
    summary = `${correct} of ${scoredTotal} correct · ${dur}`;
    saveBestScore(quiz.id, scoreNumeric, `${scoreNumeric}%`);
  }

  const domainStats = [...secMap.entries()].map(([name, val]) => {
    const pct = val.max > 0 ? Math.round((val.earned / val.max) * 100) : 0;
    const avgS = val.count > 0 ? (val.msSum / val.count / 1000).toFixed(1) : '0.0';
    return { name, pct, avgS };
  });

  const sortedByScore = domainStats.slice().sort((a, b) => b.pct - a.pct);
  const strongest = sortedByScore[0];
  const growth = sortedByScore[sortedByScore.length - 1];
  const balanced = strongest && growth && strongest.pct === growth.pct;

  const rowsHtml = domainStats.map((d) => `
    <div class="domain-row">
      <span>${esc(d.name)}</span>
      <span class="domain-track"><i class="domain-fill" style="width:${d.pct}%"></i></span>
      <span class="domain-meta tabular">${d.pct}% · ${d.avgS}s</span>
    </div>
  `).join('');

  const pacingDetail = [
    `Avg ${avgSecAll}s/item`,
    `${timeouts} timeout${timeouts === 1 ? '' : 's'}`,
    focusSwitches > 0 ? `Tab left ${focusSwitches}×` : 'Continuous focus'
  ].join(' · ');

  const plainReport = [
    `IQity — ${quiz.title}`,
    `Score: ${readout} (${band})`,
    summary,
    `Pacing: ${pacingDetail}`,
    '',
    'Factor profile:',
    ...domainStats.map((d) => `- ${d.name}: ${d.pct}% (avg ${d.avgS}s)`),
    '',
    'Note: Unproctored educational estimate; not a clinical or diagnostic evaluation.'
  ].join('\n');

  app.innerHTML = `
    <div class="runner-wrap">
      <div class="results-header">
        <p class="caption-md" style="color:var(--ash);">${esc(quiz.title)}</p>
        <div class="score-readout">${esc(readout)}</div>
        <h2 class="heading-md">${esc(band)}</h2>
        <p class="caption-md" style="color:var(--on-dark-mute);">${esc(summary)}</p>
      </div>
      <div class="runner-card">
        <h3 class="heading-md">Factor profile</h3>
        <div class="domain-bars">${rowsHtml}</div>

        <div class="insight-grid">
          <div class="insight-box">
            <span class="caption-md mute">${balanced ? 'Profile balance' : 'Strongest domain'}</span>
            <span class="body-strong">${esc(strongest.name)} (${strongest.pct}%)</span>
            <span class="caption-md body-color">${esc(DOMAIN_NOTES[strongest.name] || '')}</span>
          </div>
          <div class="insight-box">
            <span class="caption-md mute">${balanced ? 'Pacing & focus' : 'Growth area'}</span>
            <span class="body-strong">${balanced ? esc(pacingDetail) : `${esc(growth.name)} (${growth.pct}%)`}</span>
            <span class="caption-md body-color">${balanced ? 'Uniform accuracy across all assessed domains.' : esc(DOMAIN_NOTES[growth.name] || '')}</span>
          </div>
        </div>

        ${!balanced ? `<p class="caption-md mute" style="margin-top:16px;">Pacing: ${esc(pacingDetail)}</p>` : ''}

        <div class="disclaimer-box">
          This score is an unproctored educational estimate without standardized population norming. Fatigue, stress, and screen distractions can shift performance by several points; focus on the factor profile rather than a single number.
        </div>

        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="res-copy">Copy report</button>
          <button type="button" class="btn btn-secondary" id="res-print">Print / PDF</button>
          <button type="button" class="btn btn-secondary" id="res-retake">Retake</button>
          <button type="button" class="btn btn-secondary" id="res-home">All assessments</button>
        </div>
      </div>
    </div>
  `;

  $('#res-copy').onclick = () => {
    const btn = $('#res-copy');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(plainReport).then(() => {
        btn.textContent = 'Copied';
        setTimeout(() => {
          if ($('#res-copy')) $('#res-copy').textContent = 'Copy report';
        }, 2000);
      }).catch(() => {});
    }
  };
  $('#res-print').onclick = () => window.print();
  $('#res-retake').onclick = () => showReadiness(quiz.id);
  $('#res-home').onclick = renderDashboard;
}

/* ============================================================================
   Boot
   ============================================================================ */

renderDashboard();
