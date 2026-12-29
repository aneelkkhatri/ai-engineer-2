import { PHASES, SHORTS, getPhase, getShortsByPhase } from './data/index.js';
import { escapeHTML, formatInline, highlightCode } from './highlight.js';
import { renderWidget } from './widgets.js';
import { renderStoryView, unmountStoryObservers } from './story.js?v=3';

const STORAGE_KEY = 'ai-engineer-shorts-v1';

const defaultProgress = () => ({
  view: 'story',
  currentShortId: 's01',
  lang: 'py',
  codeMode: 'prod', // 'naive' | 'prod'
  posterMode: false,
  mastered: {},     // { [shortId]: true }
  missed: {},       // { [shortId]: number }
  bookmarked: {},   // { [shortId]: true }
  labChecks: {},    // { [labId:taskIdx]: true }
  streak: 0,
  bestStreak: 0,
});

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProgress();
    return { ...defaultProgress(), ...JSON.parse(raw) };
  } catch {
    return defaultProgress();
  }
}

const state = loadState();
let railFilter = 'all';
let roadmapFilter = 'all';
let drillQueue = [];
let drillIdx = 0;
let drillAnswered = false;
let lastGTime = 0;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / blocked storage errors gracefully
  }
}

function announce(msg) {
  const el = document.getElementById('sr-announcer');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
}

// =========================================================================
// Theme Toggle (Modern Web Guidance: 2-state System vs Override via <meta>)
// =========================================================================
const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');

function getSystemScheme() {
  return darkMQ.matches ? 'dark' : 'light';
}

function getEffectiveScheme() {
  const content = metaColorScheme?.content;
  if (content === 'light' || content === 'dark') return content;
  return getSystemScheme();
}

function applyThemeOverride(val) {
  if (!metaColorScheme) return;
  metaColorScheme.content = (val === 'light' || val === 'dark') ? val : 'light dark';
}

function toggleTheme() {
  const target = getEffectiveScheme() === 'dark' ? 'light' : 'dark';
  const sys = getSystemScheme();
  try {
    if (target === sys) {
      localStorage.removeItem('color-scheme');
      applyThemeOverride('light dark');
    } else {
      localStorage.setItem('color-scheme', target);
      applyThemeOverride(target);
    }
  } catch {
    applyThemeOverride(target);
  }
  announce(`Switched to ${target} theme`);
}

window.addEventListener('storage', (e) => {
  if (e.key === 'color-scheme') {
    applyThemeOverride(e.newValue ?? 'light dark');
  }
});

// =========================================================================
// Dialog Light-Dismiss Fallback (Modern Web Guidance for Safari <closedby>)
// =========================================================================
function initDialogFallbacks() {
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => btn.closest('dialog')?.close());
  });

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
    }
  }
}

// =========================================================================
// View Switching & Global Chrome Updates
// =========================================================================
function getMasteredCount() {
  return Object.keys(state.mastered).length;
}

function getDueCount() {
  return Object.keys(state.missed).filter((id) => !state.mastered[id]).length;
}

function getCompletedLabsCount() {
  return PHASES.filter((p) =>
    p.lab.tasks.every((_, i) => state.labChecks[`${p.lab.id}:${i}`])
  ).length;
}

function updateGlobalChrome() {
  const mastered = getMasteredCount();
  const pct = Math.round((mastered / SHORTS.length) * 100);
  const fill = document.getElementById('global-progress-fill');
  if (fill) fill.style.width = `${pct}%`;

  const statM = document.getElementById('stat-mastered');
  const statS = document.getElementById('stat-streak');
  if (statM) statM.textContent = `${mastered} / ${SHORTS.length}`;
  if (statS) statS.textContent = String(state.streak);

  const due = getDueCount();
  const badge = document.getElementById('drill-due-badge');
  if (badge) {
    badge.textContent = String(due);
    badge.hidden = due === 0;
  }

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === state.lang));
  });
}

function setView(viewName, opts = {}) {
  if (state.view === 'story' && viewName !== 'story') {
    unmountStoryObservers();
  }
  state.view = viewName;
  saveState();

  const titles = {
    story: 'Story Mode | AI Engineer Field Guide',
    shorts: 'Shorts Feed | AI Engineer Field Guide',
    roadmap: 'Complete Roadmap | AI Engineer Field Guide',
    drill: 'Active Recall Drill | AI Engineer Field Guide',
    labs: 'Hands-on Mini-Labs | AI Engineer Field Guide',
  };
  document.title = titles[viewName] || 'AI Engineer Field Guide';

  document.querySelectorAll('.nav-link').forEach((btn) => {
    const active = btn.dataset.view === viewName;
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  ['story', 'shorts', 'roadmap', 'drill', 'labs'].forEach((v) => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.hidden = v !== viewName;
  });

  if (viewName === 'story') {
    renderStoryCurrent();
  } else if (viewName === 'shorts') {
    renderRail();
    renderCurrentShort();
  } else if (viewName === 'roadmap') {
    renderRoadmap();
  } else if (viewName === 'drill') {
    startOrRenderDrill(Boolean(opts.resetDrill));
  } else if (viewName === 'labs') {
    renderLabs(opts.labId);
  }
  updateGlobalChrome();
  if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'instant' });
}

function recordQuizResult(short, chosenIdx) {
  const isCorrect = chosenIdx === short.quiz.answer;
  if (isCorrect) {
    state.mastered[short.id] = true;
    delete state.missed[short.id];
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    announce('Correct! Short marked mastered.');
  } else {
    state.missed[short.id] = (state.missed[short.id] || 0) + 1;
    state.streak = 0;
    announce('Incorrect. Added to Recall Drill.');
  }
  saveState();
  updateGlobalChrome();
  return isCorrect;
}

function openOutlineModal() {
  renderRailInto(document.getElementById('mobile-rail-list'), true);
  document.getElementById('outline-dialog')?.showModal();
}

function renderStoryCurrent() {
  const root = document.getElementById('story-root');
  if (!root) return;
  const idx = getCurrentIndex();
  const s = SHORTS[idx];
  renderStoryView(root, {
    short: s,
    index: idx,
    state,
    onStepShort: (delta) => stepShort(delta),
    onToggleLang: () => {
      state.lang = state.lang === 'py' ? 'ts' : 'py';
      saveState();
      updateGlobalChrome();
    },
    onToggleCodeMode: (mode) => {
      state.codeMode = mode;
      saveState();
    },
    onQuizAnswer: (short, chosen) => recordQuizResult(short, chosen),
    onSwitchToCompact: () => setView('shorts'),
    onOpenRoadmap: () => setView('roadmap'),
    onOpenIndex: () => openOutlineModal(),
    onTogglePosterMode: () => {
      state.posterMode = !state.posterMode;
      saveState();
      const shell = document.getElementById('story-shell');
      const btn = document.getElementById('story-poster-toggle');
      if (shell) shell.classList.toggle('is-poster', state.posterMode);
      if (btn) {
        btn.classList.toggle('is-active-tool', state.posterMode);
        btn.setAttribute('aria-pressed', String(state.posterMode));
        btn.textContent = state.posterMode ? 'Wide' : '9:16';
      }
    },
  });
}

// =========================================================================
// View 1: Shorts Theater & Outline Rail
// =========================================================================
function getCurrentIndex() {
  const idx = SHORTS.findIndex((s) => s.id === state.currentShortId);
  return idx >= 0 ? idx : 0;
}

function goToShort(shortId, fromView = false) {
  state.currentShortId = shortId;
  saveState();
  if (state.view === 'story') {
    renderStoryCurrent();
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else if (fromView || state.view !== 'shorts') {
    setView(state.view === 'roadmap' ? 'story' : 'shorts');
  } else {
    renderRail();
    renderCurrentShort();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function stepShort(delta) {
  const idx = getCurrentIndex();
  const nextIdx = Math.max(0, Math.min(SHORTS.length - 1, idx + delta));
  if (nextIdx !== idx) {
    goToShort(SHORTS[nextIdx].id);
  }
}

function renderRailInto(containerEl, closeDialogOnClick = false) {
  if (!containerEl) return;
  const html = PHASES.map((phase) => {
    const shorts = getShortsByPhase(phase.id).filter((s) => {
      if (railFilter === 'unseen') return !state.mastered[s.id];
      if (railFilter === 'bookmarked') return Boolean(state.bookmarked[s.id]);
      return true;
    });
    if (shorts.length === 0) return '';
    const doneInPhase = getShortsByPhase(phase.id).filter((s) => state.mastered[s.id]).length;
    const totalInPhase = getShortsByPhase(phase.id).length;
    return `
      <div class="rail-phase">
        <div class="rail-phase-head">
          <span class="rail-phase-num">0${phase.id}</span>
          <span class="rail-phase-title">${escapeHTML(phase.title)}</span>
          <span class="rail-phase-count">${doneInPhase}/${totalInPhase}</span>
        </div>
        <div class="rail-items">
          ${shorts.map((s) => {
            const isCur = s.id === state.currentShortId;
            const isMastered = Boolean(state.mastered[s.id]);
            const isMissed = Boolean(state.missed[s.id]) && !isMastered;
            const isSim = s.widget?.type === 'sim';
            return `
              <button type="button" class="rail-item ${isCur ? 'is-current' : ''} ${isMastered ? 'is-mastered' : ''} ${isMissed ? 'is-missed' : ''}" data-short-id="${s.id}">
                <span class="rail-status" aria-hidden="true">${isMastered ? '✓' : String(s.num).padStart(2, '0')}</span>
                <span class="rail-item-title">${escapeHTML(s.title)}</span>
                ${isSim ? '<span class="rail-sim-tag" title="Interactive Simulator">SIM</span>' : ''}
              </button>`;
          }).join('')}
        </div>
      </div>`;
  }).join('');

  containerEl.innerHTML = html || '<p class="empty-note">No Shorts match this filter yet.</p>';
  containerEl.querySelectorAll('[data-short-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      goToShort(btn.dataset.shortId);
      if (closeDialogOnClick) document.getElementById('outline-dialog')?.close();
    });
  });

  // Scroll active item smoothly into view inside rail
  const curBtn = containerEl.querySelector('.rail-item.is-current');
  if (curBtn && !closeDialogOnClick) {
    curBtn.scrollIntoView({ block: 'nearest' });
  }
}

function renderRail() {
  renderRailInto(document.getElementById('rail-list'), false);
}

function renderCurrentShort() {
  const idx = getCurrentIndex();
  const s = SHORTS[idx];
  const phase = getPhase(s.phaseId);
  const card = document.getElementById('short-card');
  if (!card || !s || !phase) return;

  const counter = document.getElementById('short-counter');
  if (counter) counter.textContent = `${String(s.num).padStart(2, '0')} / ${SHORTS.length}`;

  const isFirst = idx === 0;
  const isLast = idx === SHORTS.length - 1;
  ['prev-short-btn', 'prev-short-bottom-btn'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.disabled = isFirst;
  });
  ['next-short-btn', 'next-short-bottom-btn'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.disabled = isLast;
  });

  const isBookmarked = Boolean(state.bookmarked[s.id]);
  const isMastered = Boolean(state.mastered[s.id]);
  const codeBlock = s.code[state.lang][state.codeMode];
  const isPhaseEnd = idx === SHORTS.length - 1 || SHORTS[idx + 1].phaseId !== s.phaseId;

  card.innerHTML = `
    <header class="short-head">
      <div class="short-kicker-row">
        <span class="kicker-phase">Phase 0${phase.id} · ${escapeHTML(phase.title)}</span>
        <span class="kicker-sep" aria-hidden="true">/</span>
        <span class="kicker-meta">${escapeHTML(s.level)}</span>
        <span class="kicker-sep" aria-hidden="true">/</span>
        <span class="kicker-meta">${s.readSec}s read</span>
        ${s.widget?.type === 'sim' ? '<span class="kicker-sep" aria-hidden="true">/</span><span class="kicker-accent">Interactive Sim</span>' : ''}
      </div>
      <div class="short-title-row">
        <h2 class="short-title"><span class="short-num">${String(s.num).padStart(2, '0')}</span>${escapeHTML(s.title)}</h2>
        <div class="short-head-actions">
          <button type="button" class="tool-btn bookmark-btn ${isBookmarked ? 'is-saved' : ''}" id="bookmark-short-btn" aria-pressed="${isBookmarked}" aria-label="${isBookmarked ? 'Remove bookmark' : 'Bookmark this short'}">
            ${isBookmarked ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>
      <p class="short-hook">${escapeHTML(s.hook)}</p>
    </header>

    <section class="short-block" aria-label="Core mental model">
      <h3 class="block-label">Core Mental Model</h3>
      <ul class="points-list">
        ${s.points.map((pt) => `
          <li><strong>${escapeHTML(pt.lead)}.</strong> ${formatInline(pt.text)}</li>
        `).join('')}
      </ul>
    </section>

    <section class="short-block" id="short-widget-slot" aria-label="Interactive visual"></section>

    <section class="short-block code-section" aria-label="Naive versus production code">
      <div class="code-header">
        <div class="code-tabs" role="group" aria-label="Code pattern comparison">
          <button type="button" class="code-tab ${state.codeMode === 'naive' ? 'is-active is-naive' : ''}" data-code-mode="naive">Naive</button>
          <button type="button" class="code-tab ${state.codeMode === 'prod' ? 'is-active is-prod' : ''}" data-code-mode="prod">Production</button>
        </div>
        <div class="code-tools">
          <span class="code-lang-pill">${state.lang === 'py' ? 'Python' : 'TypeScript'}</span>
          <button type="button" class="code-copy-btn" id="copy-code-btn">Copy</button>
        </div>
      </div>
      <pre class="code-pre"><code>${highlightCode(codeBlock, state.lang)}</code></pre>
      <p class="code-why"><strong>Takeaway:</strong> ${formatInline(s.code.whyProd)}</p>
    </section>

    <aside class="gotcha-box" aria-label="Production gotcha">
      <div class="gotcha-title">Production Gotcha</div>
      <p>${formatInline(s.gotcha)}</p>
    </aside>

    <section class="quiz-box ${isMastered ? 'is-already-mastered' : ''}" aria-label="Active recall check">
      <div class="quiz-head">
        <span class="quiz-kicker">Active Recall</span>
        <span class="quiz-status" id="quiz-status-pill">${isMastered ? 'Mastered' : 'Verify understanding'}</span>
      </div>
      <p class="quiz-q">${formatInline(s.quiz.q)}</p>
      <div class="quiz-options" id="quiz-options">
        ${s.quiz.options.map((opt, i) => `
          <button type="button" class="quiz-opt" data-opt-idx="${i}">
            <span class="quiz-key">${i + 1}</span>
            <span class="quiz-opt-text">${formatInline(opt)}</span>
          </button>
        `).join('')}
      </div>
      <div class="quiz-feedback" id="quiz-feedback" hidden></div>
    </section>

    ${isPhaseEnd ? `
      <div class="phase-lab-cta">
        <div>
          <div class="phase-lab-kicker">End of Phase 0${phase.id} · Build Lab</div>
          <strong>${escapeHTML(phase.lab.title)}</strong>
        </div>
        <button type="button" class="btn-primary btn-sm" id="open-phase-lab-btn">Open Lab →</button>
      </div>` : ''}
  `;

  // Render embedded interactive widget or diagram
  renderWidget(document.getElementById('short-widget-slot'), s.widget);

  // Bind card controls
  document.getElementById('bookmark-short-btn')?.addEventListener('click', () => toggleBookmark(s.id));

  card.querySelectorAll('[data-code-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.codeMode = btn.dataset.codeMode;
      saveState();
      renderCurrentShort();
    });
  });

  document.getElementById('copy-code-btn')?.addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(codeBlock.trim());
      e.target.textContent = 'Copied ✓';
      setTimeout(() => { e.target.textContent = 'Copy'; }, 1500);
    } catch {
      e.target.textContent = 'Select & Copy';
    }
  });

  card.querySelectorAll('[data-opt-idx]').forEach((btn) => {
    btn.addEventListener('click', () => handleShortQuizAnswer(s, Number(btn.dataset.optIdx)));
  });

  document.getElementById('open-phase-lab-btn')?.addEventListener('click', () => {
    setView('labs', { labId: phase.lab.id });
  });
}

function toggleBookmark(shortId) {
  if (state.bookmarked[shortId]) {
    delete state.bookmarked[shortId];
    announce('Removed bookmark');
  } else {
    state.bookmarked[shortId] = true;
    announce('Saved short to bookmarks');
  }
  saveState();
  renderRail();
  renderCurrentShort();
}

function handleShortQuizAnswer(short, chosenIdx) {
  const options = document.querySelectorAll('#quiz-options .quiz-opt');
  const fb = document.getElementById('quiz-feedback');
  const pill = document.getElementById('quiz-status-pill');
  if (!fb) return;

  const isCorrect = chosenIdx === short.quiz.answer;
  options.forEach((btn, idx) => {
    btn.classList.remove('is-correct', 'is-wrong');
    if (idx === short.quiz.answer) btn.classList.add('is-correct');
    else if (idx === chosenIdx && !isCorrect) btn.classList.add('is-wrong');
  });

  if (isCorrect) {
    state.mastered[short.id] = true;
    delete state.missed[short.id];
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    if (pill) pill.textContent = '✓ Mastered';
    fb.className = 'quiz-feedback is-correct';
    fb.innerHTML = `<strong>Spot on!</strong> ${formatInline(short.quiz.explain)}`;
    announce('Correct! Short marked mastered.');
  } else {
    state.missed[short.id] = (state.missed[short.id] || 0) + 1;
    state.streak = 0;
    if (pill) pill.textContent = 'Added to Recall Drill';
    fb.className = 'quiz-feedback is-wrong';
    fb.innerHTML = `<strong>Not quite — added to your Recall Drill.</strong> ${formatInline(short.quiz.explain)}`;
    announce('Incorrect. Review explanation and try again in Recall Drill.');
  }
  fb.hidden = false;
  saveState();
  updateGlobalChrome();
  renderRail();
}

// =========================================================================
// View 2: Complete Roadmap
// =========================================================================
function renderRoadmap() {
  const mastered = getMasteredCount();
  const labsDone = getCompletedLabsCount();
  const pct = Math.round((mastered / SHORTS.length) * 100);

  const pctEl = document.getElementById('roadmap-pct');
  const barEl = document.getElementById('roadmap-progress-bar');
  const metaEl = document.getElementById('roadmap-progress-meta');
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (barEl) { barEl.value = mastered; barEl.textContent = `${pct}%`; }
  if (metaEl) metaEl.textContent = `${mastered} of ${SHORTS.length} Shorts mastered · ${labsDone} of ${PHASES.length} Labs completed`;

  const container = document.getElementById('roadmap-phases');
  if (!container) return;

  container.innerHTML = PHASES.map((phase) => {
    const allShorts = getShortsByPhase(phase.id);
    const done = allShorts.filter((s) => state.mastered[s.id]).length;
    const visible = allShorts.filter((s) => {
      if (roadmapFilter === 'sim') return s.widget?.type === 'sim';
      if (roadmapFilter === 'unseen') return !state.mastered[s.id];
      if (roadmapFilter === 'bookmarked') return Boolean(state.bookmarked[s.id]);
      if (roadmapFilter === 'mastered') return Boolean(state.mastered[s.id]);
      return true;
    });
    if (visible.length === 0) return '';

    const labDone = phase.lab.tasks.every((_, i) => state.labChecks[`${phase.lab.id}:${i}`]);
    return `
      <section class="roadmap-phase-section">
        <div class="roadmap-phase-top">
          <div>
            <div class="roadmap-phase-kicker">
              <span>Phase 0${phase.id}</span>
              <span aria-hidden="true">/</span>
              <span>${escapeHTML(phase.estTime)}</span>
            </div>
            <h3 class="roadmap-phase-title">${escapeHTML(phase.title)}</h3>
            <p class="roadmap-phase-sub">${escapeHTML(phase.subtitle)}</p>
          </div>
          <div class="roadmap-phase-prog">
            <span class="roadmap-phase-ratio">${done} / ${allShorts.length}</span>
            <progress max="${allShorts.length}" value="${done}">${done} of ${allShorts.length}</progress>
          </div>
        </div>

        <div class="roadmap-shorts-grid">
          ${visible.map((s) => {
            const isM = Boolean(state.mastered[s.id]);
            const isB = Boolean(state.bookmarked[s.id]);
            const isSim = s.widget?.type === 'sim';
            return `
              <button type="button" class="roadmap-node ${isM ? 'is-mastered' : ''}" data-open-short="${s.id}">
                <div class="roadmap-node-top">
                  <span class="node-num">${isM ? '✓ ' : ''}${String(s.num).padStart(2, '0')}</span>
                  <div class="node-tags">
                    ${isSim ? '<span class="mono-tag tag-accent">SIM</span>' : ''}
                    ${isB ? '<span class="mono-tag">SAVED</span>' : ''}
                    <span class="lvl-pill">${escapeHTML(s.level)}</span>
                  </div>
                </div>
                <div class="roadmap-node-title">${escapeHTML(s.title)}</div>
                <div class="roadmap-node-hook">${escapeHTML(s.hook)}</div>
              </button>`;
          }).join('')}
        </div>

        <div class="roadmap-lab-strip">
          <div>
            <span class="lab-tag">${labDone ? 'Lab Complete' : 'Build Lab'}</span>
            <strong>${escapeHTML(phase.lab.title)}</strong>
          </div>
          <button type="button" class="btn-ghost btn-sm" data-open-lab="${phase.lab.id}">Open Checklist →</button>
        </div>
      </section>`;
  }).join('') || '<p class="empty-note">No Shorts match this filter right now.</p>';

  container.querySelectorAll('[data-open-short]').forEach((btn) => {
    btn.addEventListener('click', () => goToShort(btn.dataset.openShort, true));
  });
  container.querySelectorAll('[data-open-lab]').forEach((btn) => {
    btn.addEventListener('click', () => setView('labs', { labId: btn.dataset.openLab }));
  });
}

// =========================================================================
// View 3: Active Recall Drill (Spaced Review)
// =========================================================================
function buildDrillQueue() {
  const missed = SHORTS.filter((s) => state.missed[s.id] && !state.mastered[s.id]);
  const unmastered = SHORTS.filter((s) => !state.mastered[s.id] && !state.missed[s.id]);
  const reviewPool = SHORTS.filter((s) => state.mastered[s.id]);
  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
  return [...shuffle(missed), ...shuffle(unmastered), ...shuffle(reviewPool)].slice(0, 10);
}

function startOrRenderDrill(forceReset = false) {
  if (forceReset || drillQueue.length === 0 || drillIdx >= drillQueue.length) {
    drillQueue = buildDrillQueue();
    drillIdx = 0;
    drillAnswered = false;
  }
  renderDrillCard();
}

function renderDrillCard() {
  const container = document.getElementById('drill-container');
  if (!container) return;

  if (drillIdx >= drillQueue.length) {
    container.innerHTML = `
      <div class="drill-done-card">
        <h3>Drill Session Complete!</h3>
        <p>Current streak: <strong>${state.streak}</strong> · Best streak: <strong>${state.bestStreak}</strong> · Total mastered: <strong>${getMasteredCount()}/${SHORTS.length}</strong></p>
        <div class="drill-done-actions">
          <button type="button" class="btn-primary" id="drill-again-btn">Start Another 10-Card Drill</button>
          <button type="button" class="btn-ghost" id="drill-to-shorts-btn">Back to Shorts</button>
        </div>
      </div>`;
    document.getElementById('drill-again-btn')?.addEventListener('click', () => startOrRenderDrill(true));
    document.getElementById('drill-to-shorts-btn')?.addEventListener('click', () => setView('shorts'));
    return;
  }

  const s = drillQueue[drillIdx];
  const phase = getPhase(s.phaseId);
  drillAnswered = false;

  container.innerHTML = `
    <div class="drill-card">
      <div class="drill-top">
        <span class="kicker-phase">Phase 0${phase.id} · ${String(s.num).padStart(2, '0')} ${escapeHTML(s.title)}</span>
        <span class="kicker-meta">Card ${drillIdx + 1} / ${drillQueue.length} · Streak ${state.streak}</span>
      </div>
      <h3 class="drill-question">${formatInline(s.quiz.q)}</h3>
      <div class="quiz-options" id="drill-options">
        ${s.quiz.options.map((opt, i) => `
          <button type="button" class="quiz-opt" data-drill-opt="${i}">
            <span class="quiz-key">${i + 1}</span>
            <span class="quiz-opt-text">${formatInline(opt)}</span>
          </button>
        `).join('')}
      </div>
      <div class="quiz-feedback" id="drill-feedback" hidden></div>
      <div class="drill-footer">
        <button type="button" class="btn-ghost btn-sm" id="drill-open-short-btn">Review Full Short #${s.num}</button>
        <button type="button" class="btn-primary btn-sm" id="drill-next-btn" hidden>Next Card →</button>
      </div>
    </div>`;

  container.querySelectorAll('[data-drill-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (drillAnswered) return;
      drillAnswered = true;
      const chosen = Number(btn.dataset.drillOpt);
      const ok = chosen === s.quiz.answer;
      container.querySelectorAll('[data-drill-opt]').forEach((b, idx) => {
        if (idx === s.quiz.answer) b.classList.add('is-correct');
        else if (idx === chosen && !ok) b.classList.add('is-wrong');
      });
      const fb = document.getElementById('drill-feedback');
      if (ok) {
        state.mastered[s.id] = true;
        delete state.missed[s.id];
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);
        fb.className = 'quiz-feedback is-correct';
        fb.innerHTML = `<strong>Correct!</strong> ${formatInline(s.quiz.explain)}`;
      } else {
        state.missed[s.id] = (state.missed[s.id] || 0) + 1;
        state.streak = 0;
        fb.className = 'quiz-feedback is-wrong';
        fb.innerHTML = `<strong>Review this concept:</strong> ${formatInline(s.quiz.explain)}`;
      }
      fb.hidden = false;
      document.getElementById('drill-next-btn').hidden = false;
      saveState();
      updateGlobalChrome();
    });
  });

  document.getElementById('drill-open-short-btn')?.addEventListener('click', () => goToShort(s.id, true));
  document.getElementById('drill-next-btn')?.addEventListener('click', () => {
    drillIdx += 1;
    renderDrillCard();
  });
}

// =========================================================================
// View 4: Hands-on Mini-Labs
// =========================================================================
function renderLabs(scrollToLabId) {
  const grid = document.getElementById('labs-grid');
  if (!grid) return;

  grid.innerHTML = PHASES.map((phase) => {
    const lab = phase.lab;
    const doneTasks = lab.tasks.filter((_, i) => state.labChecks[`${lab.id}:${i}`]).length;
    const allDone = doneTasks === lab.tasks.length;
    return `
      <article class="lab-card ${allDone ? 'is-complete' : ''}" id="${lab.id}">
        <header class="lab-card-head">
          <div>
            <span class="kicker-phase">Phase 0${phase.id} · ${escapeHTML(phase.title)}</span>
            <h3 class="lab-title">${escapeHTML(lab.title)}</h3>
          </div>
          <span class="lab-prog-pill">${doneTasks} / ${lab.tasks.length}</span>
        </header>
        <p class="lab-goal">${escapeHTML(lab.goal)}</p>
        <div class="lab-stack"><strong>Suggested Stack:</strong> ${escapeHTML(lab.stack)}</div>

        <div class="lab-section-title">Build Checklist</div>
        <div class="lab-tasks">
          ${lab.tasks.map((t, i) => {
            const key = `${lab.id}:${i}`;
            const checked = Boolean(state.labChecks[key]);
            return `
              <label class="lab-task-item" for="chk-${key}">
                <input type="checkbox" id="chk-${key}" data-lab-check="${key}" ${checked ? 'checked' : ''}>
                <span>${escapeHTML(t)}</span>
              </label>`;
          }).join('')}
        </div>

        <div class="lab-section-title">Production Acceptance Criteria</div>
        <ul class="lab-criteria">
          ${lab.acceptance.map((a) => `<li>${escapeHTML(a)}</li>`).join('')}
        </ul>

        <div class="lab-card-footer">
          <button type="button" class="btn-ghost btn-sm" data-copy-lab="${phase.id}">Copy Spec Markdown</button>
          <button type="button" class="btn-ghost btn-sm" data-review-phase="${phase.id}">Review ${escapeHTML(phase.badge)} Shorts →</button>
        </div>
      </article>`;
  }).join('');

  grid.querySelectorAll('[data-lab-check]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const k = chk.dataset.labCheck;
      if (chk.checked) state.labChecks[k] = true;
      else delete state.labChecks[k];
      saveState();
      renderLabs();
    });
  });

  grid.querySelectorAll('[data-copy-lab]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const p = getPhase(Number(btn.dataset.copyLab));
      const md = `# ${p.lab.title}\n\n**Goal:** ${p.lab.goal}\n**Stack:** ${p.lab.stack}\n\n## Tasks\n${p.lab.tasks.map((t) => `- [ ] ${t}`).join('\n')}\n\n## Acceptance Criteria\n${p.lab.acceptance.map((a) => `- ${a}`).join('\n')}\n`;
      try {
        await navigator.clipboard.writeText(md);
        btn.textContent = 'Copied Spec ✓';
        setTimeout(() => { btn.textContent = 'Copy Spec Markdown'; }, 1600);
      } catch {
        btn.textContent = 'Copy failed';
      }
    });
  });

  grid.querySelectorAll('[data-review-phase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const first = getShortsByPhase(Number(btn.dataset.reviewPhase))[0];
      if (first) goToShort(first.id, true);
    });
  });

  if (scrollToLabId) {
    requestAnimationFrame(() => {
      document.getElementById(scrollToLabId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
}

// =========================================================================
// Search Modal
// =========================================================================
function renderSearchResults(query = '') {
  const box = document.getElementById('search-results');
  if (!box) return;
  const q = query.trim().toLowerCase();

  const matches = SHORTS.filter((s) => {
    if (!q) return true;
    const phase = getPhase(s.phaseId);
    const hay = `${s.title} ${s.hook} ${s.gotcha} ${phase.title} ${s.points.map((p) => p.lead + ' ' + p.text).join(' ')}`.toLowerCase();
    return hay.includes(q);
  }).slice(0, 14);

  if (matches.length === 0) {
    box.innerHTML = '<p class="empty-note">No matching topics found. Try "RAG", "MCP", "eval", "caching", or "injection".</p>';
    return;
  }

  box.innerHTML = matches.map((s) => {
    const phase = getPhase(s.phaseId);
    return `
      <button type="button" class="search-result-item" role="option" data-jump-short="${s.id}">
        <span class="search-res-num">${String(s.num).padStart(2, '0')}</span>
        <span class="search-res-body">
          <strong>${escapeHTML(s.title)}</strong>
          <span>Phase 0${phase.id} · ${escapeHTML(s.hook)}</span>
        </span>
        ${s.widget?.type === 'sim' ? '<span class="mono-tag tag-accent">SIM</span>' : ''}
      </button>`;
  }).join('');

  box.querySelectorAll('[data-jump-short]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('search-dialog')?.close();
      goToShort(btn.dataset.jumpShort, true);
    });
  });
}

// =========================================================================
// Global Event Wiring & Keyboard Shortcuts
// =========================================================================
function init() {
  initDialogFallbacks();

  // Top nav
  document.querySelectorAll('.nav-link').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });
  document.getElementById('brand-home-btn')?.addEventListener('click', () => setView('story'));
  document.getElementById('theme-toggle-btn')?.addEventListener('click', toggleTheme);

  // Language switch
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      saveState();
      updateGlobalChrome();
      if (state.view === 'shorts') {
        renderCurrentShort();
      } else if (state.view === 'story') {
        const idx = getCurrentIndex();
        const s = SHORTS[idx];
        const preCode = document.querySelector('.story-code-wrap .code-pre code');
        const langBtn = document.getElementById('story-lang-btn');
        if (preCode && s) preCode.innerHTML = highlightCode(s.code[state.lang][state.codeMode], state.lang);
        if (langBtn) langBtn.textContent = state.lang === 'py' ? 'Python ⇄ TS' : 'TypeScript ⇄ Py';
      }
      announce(`Code snippets switched to ${state.lang === 'py' ? 'Python' : 'TypeScript'}`);
    });
  });

  // Short navigation
  ['prev-short-btn', 'prev-short-bottom-btn'].forEach((id) =>
    document.getElementById(id)?.addEventListener('click', () => stepShort(-1))
  );
  ['next-short-btn', 'next-short-bottom-btn'].forEach((id) =>
    document.getElementById(id)?.addEventListener('click', () => stepShort(1))
  );

  // Rail filters
  document.querySelectorAll('[data-rail-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      railFilter = btn.dataset.railFilter;
      document.querySelectorAll('[data-rail-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderRail();
    });
  });

  // Roadmap filters & buttons
  document.querySelectorAll('[data-roadmap-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      roadmapFilter = btn.dataset.roadmapFilter;
      document.querySelectorAll('[data-roadmap-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderRoadmap();
    });
  });
  document.getElementById('resume-learning-btn')?.addEventListener('click', () => {
    const nextUnmastered = SHORTS.find((s) => !state.mastered[s.id]) || SHORTS[0];
    goToShort(nextUnmastered.id, true);
  });

  // Dialog openers
  const searchDialog = document.getElementById('search-dialog');
  const searchInput = document.getElementById('search-input');
  const openSearch = () => {
    renderSearchResults(searchInput?.value || '');
    searchDialog?.showModal();
    searchInput?.focus();
    searchInput?.select();
  };
  document.getElementById('open-search-btn')?.addEventListener('click', openSearch);
  searchInput?.addEventListener('input', () => renderSearchResults(searchInput.value));

  document.getElementById('open-outline-btn')?.addEventListener('click', openOutlineModal);
  document.getElementById('open-story-mode-btn')?.addEventListener('click', () => setView('story'));

  const shortcutsDialog = document.getElementById('shortcuts-dialog');
  document.getElementById('open-shortcuts-btn')?.addEventListener('click', () => shortcutsDialog?.showModal());
  document.getElementById('reset-progress-open-btn')?.addEventListener('click', () => shortcutsDialog?.showModal());

  // Export & Clear progress
  document.getElementById('export-progress-btn')?.addEventListener('click', async () => {
    const msg = document.getElementById('progress-action-msg');
    try {
      await navigator.clipboard.writeText(JSON.stringify(state, null, 2));
      if (msg) msg.textContent = 'Progress JSON copied to clipboard ✓';
    } catch {
      if (msg) msg.textContent = 'Could not copy automatically.';
    }
  });

  let confirmReset = false;
  const clearBtn = document.getElementById('clear-progress-btn');
  clearBtn?.addEventListener('click', () => {
    const msg = document.getElementById('progress-action-msg');
    if (!confirmReset) {
      confirmReset = true;
      clearBtn.textContent = 'Click again to confirm reset';
      if (msg) msg.textContent = 'Warning: this clears mastered Shorts, bookmarks, and lab checklists.';
      setTimeout(() => {
        confirmReset = false;
        clearBtn.textContent = 'Reset All Progress';
      }, 4000);
      return;
    }
    Object.assign(state, defaultProgress());
    saveState();
    confirmReset = false;
    clearBtn.textContent = 'Reset All Progress';
    if (msg) msg.textContent = 'All local progress reset.';
    setView(state.view);
  });

  // Keyboard shortcuts (ignored while typing inside inputs/textareas/selects or open dialogs)
  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    if (isTyping || document.querySelector('dialog[open]')) return;

    const k = e.key.toLowerCase();
    if (e.key === '/') { e.preventDefault(); openSearch(); return; }
    if (e.key === '?') { e.preventDefault(); shortcutsDialog?.showModal(); return; }

    // Two-key "g + view" navigation
    if (Date.now() - lastGTime < 800) {
      lastGTime = 0;
      if (k === 'v') { setView('story'); return; }
      if (k === 's') { setView('shorts'); return; }
      if (k === 'r') { setView('roadmap'); return; }
      if (k === 'd') { setView('drill'); return; }
      if (k === 'l') { setView('labs'); return; }
    }
    if (k === 'g') { lastGTime = Date.now(); return; }

    if (state.view === 'story') {
      if (k === 'j' || e.key === 'ArrowRight') { stepShort(1); }
      else if (k === 'k' || e.key === 'ArrowLeft') { stepShort(-1); }
      else if (k === 'b') { toggleBookmark(state.currentShortId); }
      else if (k === 'c') {
        state.codeMode = state.codeMode === 'prod' ? 'naive' : 'prod';
        saveState();
        renderStoryCurrent();
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        document.querySelector(`[data-story-opt="${Number(e.key) - 1}"]`)?.click();
      }
    } else if (state.view === 'shorts') {
      if (k === 'j' || e.key === 'ArrowRight') { stepShort(1); }
      else if (k === 'k' || e.key === 'ArrowLeft') { stepShort(-1); }
      else if (k === 'b') { toggleBookmark(state.currentShortId); }
      else if (k === 'c') {
        state.codeMode = state.codeMode === 'prod' ? 'naive' : 'prod';
        saveState();
        renderCurrentShort();
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const s = SHORTS[getCurrentIndex()];
        if (s) handleShortQuizAnswer(s, Number(e.key) - 1);
      }
    } else if (state.view === 'drill') {
      if (['1', '2', '3', '4'].includes(e.key)) {
        document.querySelector(`[data-drill-opt="${Number(e.key) - 1}"]`)?.click();
      } else if (e.key === 'Enter' || k === 'j') {
        const nxt = document.getElementById('drill-next-btn');
        if (nxt && !nxt.hidden) nxt.click();
      }
    }
  });

  // Boot initial view
  setView(state.view || 'story');
}

init();
