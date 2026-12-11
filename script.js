'use strict';

/* ============================================================================
   IQity — Assessment Runner & Dashboard
   ============================================================================ */

const STORAGE_BEST = 'iqity_best_v3';

const { ASSESSMENTS, renderMatrixCell, clamp } = window.IQITY_BATTERIES;

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const app = $('#app');
const topNav = $('#top-nav');
const confirmModal = $('#confirm-modal');

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ============================================================================
   Timer & Run Lifecycle
   ============================================================================ */

const activeTimeouts = new Set();
const activeIntervals = new Set();
let runToken = 0;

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

function renderNav(inRunner, quizTitle = '') {
  if (!inRunner) {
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
    $('#nav-start-full').onclick = () => startQuiz('full-cognitive');
  } else {
    topNav.innerHTML = `
      <div class="nav-inner">
        <span class="body-strong">${esc(quizTitle)}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="nav-exit">Exit</button>
      </div>
    `;
    $('#nav-exit').onclick = requestExit;
  }
}

/* ============================================================================
   Dashboard View
   ============================================================================ */

let activeRun = null;

function renderDashboard() {
  clearAllRunTimers();
  runToken++;
  activeRun = null;
  renderNav(false);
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
          <span><kbd>1-6</kbd> quick option key</span>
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
        <span>IQity</span>
        <span class="tabular">${ASSESSMENTS.length} assessments</span>
      </footer>
    </div>
  `;

  $$('[data-start]', app).forEach((btn) => {
    btn.onclick = () => startQuiz(btn.dataset.start);
  });
}

/* ============================================================================
   Quiz Runner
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
    t0: Date.now(),
    token: runToken
  };

  renderNav(true, quiz.title);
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
  const { items, idx } = activeRun;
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
    app.innerHTML = `
      <div class="runner-wrap">
        <div class="runner-card">
          <p class="caption-md mute tabular">Part ${part} of ${sections.length}</p>
          <h1 class="display-xl" style="margin-top:4px;">${esc(item.secName)}</h1>
          <p class="body-md body-color" style="margin-top:12px;">${esc(item.secDesc)}</p>
          <div class="runner-footer">
            <button type="button" class="btn btn-primary" id="sec-start">Start</button>
          </div>
        </div>
      </div>
    `;
    $('#sec-start').onclick = showCurrentItem;
  } else {
    showCurrentItem();
  }
}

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

function completeItem(ok) {
  if (!activeRun) return;
  clearAllRunTimers();
  activeRun.results[activeRun.idx] = Boolean(ok);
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
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, item.t)}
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
    b.onclick = () => completeItem(Number(b.dataset.i) === item.a);
  });
  startItemTimer(item.t, () => completeItem(false));
}

function renderMatrix(item) {
  let g = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      g += r === 2 && c === 2 ? '<div>?</div>' : `<div>${renderMatrixCell(item.f(r, c))}</div>`;
    }
  }
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, item.t)}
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
    b.onclick = () => completeItem(Number(b.dataset.i) === item.a);
  });
  startItemTimer(item.t, () => completeItem(false));
}

function renderStroop(item) {
  const promptText = item.ask === 'INK'
    ? 'Select the INK COLOR (ignore the written word):'
    : 'Select the WRITTEN WORD (ignore the ink color):';
  app.innerHTML = `
    <div class="runner-wrap">
      <div class="runner-card">
        ${runnerHeader(item, item.t)}
        <div class="tui-stage">
          <p class="stroop-target">${esc(promptText)}</p>
          <div class="stroop-word" style="color:${item.inkColor};">${esc(item.word)}</div>
        </div>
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
    b.onclick = () => completeItem(Number(b.dataset.i) === item.a);
  });
  startItemTimer(item.t, () => completeItem(false));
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
      completeItem(val === exp);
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
    completeItem(sel.size === item.cells.length && item.cells.every((c) => sel.has(c)));
  };
}

/* ============================================================================
   Keyboard Shortcut (1-6) for Options
   ============================================================================ */

document.addEventListener('keydown', (e) => {
  if (!activeRun || confirmModal.open) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const n = Number(e.key);
  if (n >= 1 && n <= 6) {
    const btns = $$('.opt', app);
    if (btns[n - 1]) btns[n - 1].click();
  }
});

/* ============================================================================
   Results View
   ============================================================================ */

const W = (k) => 1 + 0.25 * (k || 0);

function renderResults() {
  const { quiz, items, results, scoredTotal, t0 } = activeRun;
  clearAllRunTimers();

  const secMap = new Map();
  let tot = 0;
  let max = 0;
  let correct = 0;

  items.forEach((it, i) => {
    if (isStudyItem(it)) return;
    const ok = Boolean(results[i]);
    const w = W(it.k);
    max += w;
    if (ok) {
      tot += w;
      correct++;
    }
    if (!secMap.has(it.secName)) secMap.set(it.secName, { earned: 0, max: 0 });
    const entry = secMap.get(it.secName);
    entry.max += w;
    if (ok) entry.earned += w;
  });

  const p = max > 0 ? tot / max : 0;
  const mins = Math.max(1, Math.round((Date.now() - t0) / 60000));
  const secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
  const dur = secs < 60 ? `${secs}s` : `${mins} min`;

  let readout;
  let band;
  let summary;
  let scoreNumeric;

  if (quiz.scoringMode === 'iq') {
    scoreNumeric = Math.round(clamp(55, 145, 100 + (15 * (p - 0.5)) / 0.17));
    readout = String(scoreNumeric);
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
    summary = `Range ${scoreNumeric - 8}–${scoreNumeric + 8} · ${correct} of ${scoredTotal} correct · ${dur}`;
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

  const rowsHtml = [...secMap.entries()].map(([name, val]) => {
    const pct = val.max > 0 ? Math.round((val.earned / val.max) * 100) : 0;
    return `
      <div class="domain-row">
        <span>${esc(name)}</span>
        <span class="domain-track"><i class="domain-fill" style="width:${pct}%"></i></span>
        <span class="tabular" style="text-align:right;">${pct}%</span>
      </div>
    `;
  }).join('');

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
        <div class="runner-footer">
          <button type="button" class="btn btn-primary" id="res-retake">Retake</button>
          <button type="button" class="btn btn-secondary" id="res-home">All assessments</button>
        </div>
      </div>
    </div>
  `;

  activeRun = null;
  $('#res-retake').onclick = () => startQuiz(quiz.id);
  $('#res-home').onclick = renderDashboard;
}

/* ============================================================================
   Boot
   ============================================================================ */

renderDashboard();
