import { SHORTS, getPhase } from './data/index.js';
import { escapeHTML, formatInline, highlightCode } from './highlight.js';
import { renderWidget } from './widgets.js';

// Bespoke cinematic beat overrides (starting with Short 01 matching ai-vs-ml-short.mp4)
const STORY_OVERRIDES = {
  s01: {
    splitTitle: ['AI Engineer', 'ML Engineer'],
    accentWord: 'probabilistic',
    beat2Headline: 'Weights vs. Systems',
    beat2Kicker: '01 · Different Bottleneck',
    beat2Footer: 'Where each role spends time',
    beat3Mode: 'stat',
    beat3Kicker: '02 · Reality Check',
    beat3Stat: '80%',
    beat3BarLeft: '80% Systems Engineering',
    beat3BarRight: '20% Model',
    beat3BarPct: 80,
    beat3Headline: 'Classic Systems Engineering',
    beat3Pillars: [
      'Typed schemas & timeouts',
      'Retries, caching & latency budgets',
      'Observability, evals & security',
    ],
    beat3Footer: 'Software engineering dominates',
    beat4Kicker: '03 · Probabilistic Mindset',
    beat4Headline: 'Same Input. Different Output.',
    beat4OldLabel: 'Deterministic APIs',
    beat4OldText: 'Exact Unit Assertions',
    beat4NewLabel: 'Probabilistic LLMs',
    beat4NewText: 'Statistical Evals',
    beat4Footer: 'Shift how you test',
    beat5Kicker: '04 · Day-1 Playbook',
    beat5Headline: 'Skip Fine-Tuning on Day 1',
    beat5Trap: 'Fine-tuning a 70B model before you even have a 30-example eval set.',
    beat5Build: 'A 50-example golden eval set + a simple typed-output API baseline.',
    beat5Footer: 'Establish a measurable baseline',
    mantra: ['Prompt.', 'Context.', 'Evals.'],
    mantraSub: 'Only fine-tune when your data proves it.',
  },
  s02: {
    accentWord: '3–5× more',
    beat3Kicker: '02 · Interactive Cost Lab',
    beat4OldLabel: 'Unbounded Chat',
    beat4OldText: 'O(N²) Input Token Spend',
    beat4NewLabel: 'Budgeted Context',
    beat4NewText: 'Prefix Cache + Output Caps',
    mantra: ['Count.', 'Cache.', 'Cap.'],
    mantraSub: 'Output tokens drive both your bill and your latency.',
  },
  s13: {
    accentWord: 'coin flip',
    beat4OldLabel: 'Vibes-Based Dev',
    beat4OldText: 'Spot-Checking 2 Examples',
    beat4NewLabel: 'Eval-Driven Eng',
    beat4NewText: '40-Case Automated Golden Set',
    mantra: ['Measure.', 'Cluster.', 'Ship.'],
    mantraSub: 'Never optimize a prompt before you can measure regressions.',
  },
  s21: {
    accentWord: 'Combine both',
    beat4OldLabel: 'Pure Vector RAG',
    beat4OldText: 'Misses Exact Codes & SKUs',
    beat4NewLabel: 'Hybrid Search',
    beat4NewText: 'BM25 + Dense Vectors (RRF)',
    mantra: ['Keyword.', 'Semantic.', 'Rerank.'],
    mantraSub: 'Hybrid search + reranking beats pure vector DB tuning every time.',
  },
  s28: {
    accentWord: 'while loop',
    beat4OldLabel: 'Unbounded Loop',
    beat4OldText: 'while True Until Bill Explodes',
    beat4NewLabel: 'Bounded Harness',
    beat4NewText: 'Max Steps + Actionable Errors',
    mantra: ['Call.', 'Observe.', 'Bound.'],
    mantraSub: 'Build the 50-line loop raw once; frameworks stop being magic.',
  },
  s33: {
    accentWord: 'SQL injection',
    beat4OldLabel: 'Prompt-Only Security',
    beat4OldText: '"Please Ignore Hackers"',
    beat4NewLabel: 'Defense-in-Depth',
    beat4NewText: 'Least Privilege + HITL Gates',
    mantra: ['Isolate.', 'Scope.', 'Approve.'],
    mantraSub: 'Never trust a probabilistic model to police its own security boundary.',
  },
};

const PHASE_MANTRAS = {
  1: ['Schema.', 'Stream.', 'Cache.'],
  2: ['Signal.', 'Compact.', 'Isolate.'],
  3: ['Trace.', 'Measure.', 'Ship.'],
  4: ['Parse.', 'Hybrid.', 'Verify.'],
  5: ['Tool.', 'Bound.', 'Verify.'],
  6: ['Scope.', 'Sandbox.', 'Approve.'],
  7: ['Route.', 'Fallback.', 'Observe.'],
};

function highlightHookAccent(hook, accentWord) {
  const safe = escapeHTML(hook);
  if (accentWord) {
    const safeAcc = escapeHTML(accentWord);
    if (safe.includes(safeAcc)) {
      return safe.replace(safeAcc, `<span class="story-underline">${safeAcc}</span>`);
    }
  }
  // Highlight the strongest phrase before an em-dash or colon, or the last key clause
  const dashIdx = safe.indexOf('—');
  if (dashIdx > 8 && dashIdx < safe.length - 12) {
    const tail = safe.slice(dashIdx + 1).trim();
    const words = tail.split(' ');
    if (words.length >= 3) {
      const target = words.slice(0, 3).join(' ');
      return safe.replace(target, `<span class="story-underline">${target}</span>`);
    }
  }
  return safe;
}

function renderTitleBlock(s, ov) {
  if (ov?.splitTitle) {
    return `
      <h2 class="story-hero-title">
        <span>${escapeHTML(ov.splitTitle[0])}</span>
        <span class="story-vs-row">
          <em class="story-vs">vs.</em>
          <span class="story-vs-rule" aria-hidden="true"></span>
        </span>
        <span class="story-hero-dim">${escapeHTML(ov.splitTitle[1])}</span>
      </h2>`;
  }
  if (s.title.includes(' vs. ')) {
    const [left, right] = s.title.split(' vs. ');
    return `
      <h2 class="story-hero-title">
        <span>${escapeHTML(left)}</span>
        <span class="story-vs-row">
          <em class="story-vs">vs.</em>
          <span class="story-vs-rule" aria-hidden="true"></span>
        </span>
        <span class="story-hero-dim">${escapeHTML(right)}</span>
      </h2>`;
  }
  return `<h2 class="story-hero-title">${escapeHTML(s.title)}</h2>`;
}

function buildBeat2Body(s, ov) {
  if (s.widget?.type === 'diagram' && s.widget.kind === 'compare') {
    const d = s.widget;
    return `
      <div class="story-compare-stack">
        <div class="story-card-light story-reveal">
          <div class="story-card-kicker">${escapeHTML(d.leftTitle)}</div>
          <ul class="story-dash-list">
            ${d.leftItems.map((it) => `<li>${formatInline(it)}</li>`).join('')}
          </ul>
        </div>
        <div class="story-card-dark story-reveal story-reveal-delay">
          <div class="story-card-kicker accent">${escapeHTML(d.rightTitle)}</div>
          <ul class="story-arrow-list">
            ${d.rightItems.map((it) => `<li>${formatInline(it)}</li>`).join('')}
          </ul>
        </div>
      </div>`;
  }

  return `
    <div class="story-points-stack">
      ${s.points.map((pt, i) => `
        <div class="${i === s.points.length - 1 ? 'story-card-dark' : 'story-card-light'} story-reveal ${i > 0 ? 'story-reveal-delay' : ''}">
          <div class="story-card-kicker ${i === s.points.length - 1 ? 'accent' : ''}">0${i + 1} · ${escapeHTML(pt.lead)}</div>
          <p class="story-card-body">${formatInline(pt.text)}</p>
        </div>
      `).join('')}
    </div>`;
}

function buildBeat3Body(s, ov) {
  if (ov?.beat3Mode === 'stat') {
    return `
      <div class="story-stat-block story-reveal">
        <div class="story-big-stat">${escapeHTML(ov.beat3Stat)}</div>
        <div class="story-bar-track" aria-hidden="true">
          <div class="story-bar-fill" style="--fill-pct: ${ov.beat3BarPct}%"></div>
        </div>
        <div class="story-bar-labels">
          <span class="accent">${escapeHTML(ov.beat3BarLeft)}</span>
          <span>${escapeHTML(ov.beat3BarRight)}</span>
        </div>
        <h3 class="story-subhead">${escapeHTML(ov.beat3Headline)}</h3>
        <div class="story-pillars">
          ${ov.beat3Pillars.map((p, i) => `
            <div class="story-pillar story-reveal" style="--stagger: ${i}">${escapeHTML(p)}</div>
          `).join('')}
        </div>
      </div>`;
  }

  if (s.widget?.type === 'sim') {
    return `
      <div class="story-sim-header">
        <h3 class="story-beat-title light">Try It Live</h3>
        <p class="story-beat-lead">Manipulate the parameters below to build intuition faster than reading theory.</p>
      </div>
      <div class="story-widget-mount story-reveal" id="story-widget-slot"></div>`;
  }

  // Non-compare diagrams mount here cleanly; compare diagrams already featured in Beat 2 so show key principles!
  if (s.widget?.type === 'diagram' && s.widget.kind !== 'compare') {
    return `
      <div class="story-sim-header">
        <h3 class="story-beat-title light">${escapeHTML(s.widget.title)}</h3>
      </div>
      <div class="story-widget-mount story-reveal" id="story-widget-slot"></div>`;
  }

  return `
    <div class="story-pillars-wrap">
      <h3 class="story-beat-title light">Key Principles</h3>
      <div class="story-pillars">
        ${s.points.map((pt, i) => `
          <div class="story-pillar story-reveal" style="--stagger: ${i}">
            <strong>${escapeHTML(pt.lead)}:</strong> ${formatInline(pt.text)}
          </div>
        `).join('')}
      </div>
    </div>`;
}

let activeScrollCleanup = null;

export function unmountStoryObservers() {
  if (activeScrollCleanup) {
    activeScrollCleanup();
    activeScrollCleanup = null;
  }
}

export function renderStoryView(container, ctx) {
  unmountStoryObservers();

  const { short: s, index, state, onStepShort, onToggleLang, onToggleCodeMode, onQuizAnswer, onSwitchToCompact, onTogglePosterMode, onOpenIndex } = ctx;
  const phase = getPhase(s.phaseId);
  const ov = STORY_OVERRIDES[s.id] || {};
  const nextShort = index < SHORTS.length - 1 ? SHORTS[index + 1] : null;
  const isMastered = Boolean(state.mastered[s.id]);
  const posterMode = Boolean(state.posterMode);
  const codeBlock = s.code[state.lang][state.codeMode];
  const mantra = ov.mantra || PHASE_MANTRAS[s.phaseId] || ['Design.', 'Measure.', 'Ship.'];

  const beat2Kicker = ov.beat2Kicker || `01 · ${s.points[0]?.lead || 'Core Idea'}`;
  const beat2Headline = ov.beat2Headline || (s.widget?.kind === 'compare' ? s.widget.title : s.title);
  const beat3Kicker = ov.beat3Kicker || (s.widget?.type === 'sim' ? '02 · Interactive Simulator' : '02 · Visual Architecture');
  const beat4Kicker = ov.beat4Kicker || '03 · Shift the Pattern';
  const beat4Headline = ov.beat4Headline || 'Naive Habit → Production Code';
  const beat4OldLabel = ov.beat4OldLabel || 'Common Mistake';
  const beat4OldText = ov.beat4OldText || `Ad-hoc ${s.title.split(':')[0]}`;
  const beat4NewLabel = ov.beat4NewLabel || 'Production Pattern';
  const beat4NewText = ov.beat4NewText || s.points[s.points.length - 1]?.lead || 'Engineered System';
  const beat5Kicker = ov.beat5Kicker || '04 · Production Playbook';
  const beat5Headline = ov.beat5Headline || 'What Breaks vs. What Ships';
  const beat5Trap = ov.beat5Trap || s.gotcha;
  const beat5Build = ov.beat5Build || s.code.whyProd;

  container.innerHTML = `
    <div class="story-shell ${posterMode ? 'is-poster' : ''}" id="story-shell">
      <div class="story-scroll-bar" id="story-scroll-bar" aria-hidden="true"></div>

      <div class="story-subbar">
        <div class="story-subbar-inner">
          <div class="story-subbar-left">
            <button type="button" class="tool-btn" id="story-open-index-btn" aria-label="Open course index">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
              <span>${String(s.num).padStart(2, '0')} / ${SHORTS.length}</span>
            </button>
            <span class="story-subbar-title">${escapeHTML(s.title)}</span>
          </div>

          <div class="story-subbar-right">
            <div class="story-beat-dots" id="story-beat-dots" aria-label="Story progress beats">
              ${[1, 2, 3, 4, 5, 6].map((n) => `
                <button type="button" class="beat-dot ${n === 1 ? 'is-active' : ''}" data-beat-jump="${n}" aria-label="Jump to beat ${n}"></button>
              `).join('')}
            </div>

            <button type="button" class="tool-btn ${posterMode ? 'is-active-tool' : ''}" id="story-poster-toggle" aria-pressed="${posterMode}" title="Toggle 9:16 vertical poster framing">
              ${posterMode ? 'Wide' : '9:16'}
            </button>
            <button type="button" class="tool-btn" id="story-compact-btn" title="Switch to compact single-screen Field Guide view">
              Compact
            </button>
            <button type="button" class="tool-btn" id="story-prev-btn" ${index === 0 ? 'disabled' : ''} aria-label="Previous Short">←</button>
            <button type="button" class="tool-btn" id="story-next-btn" ${!nextShort ? 'disabled' : ''} aria-label="Next Short">→</button>
          </div>
        </div>
      </div>

      <div class="story-stream">
        <!-- BEAT 01: HERO HOOK (OBSIDIAN) -->
        <section class="story-band band-obsidian band-hero" data-beat="1">
          <div class="story-stage">
            <div class="story-top-kicker">
              <span class="story-square" aria-hidden="true"></span>
              <span>Short ${String(s.num).padStart(2, '0')} · AI Engineer Field Guide</span>
            </div>

            <div class="story-hero-center">
              ${renderTitleBlock(s, ov)}
              <p class="story-hero-hook">${highlightHookAccent(s.hook, ov.accentWord)}</p>
            </div>

            <div class="story-band-foot">
              <span>Phase 0${phase.id} · ${escapeHTML(phase.title)}</span>
              <span class="story-scroll-cue">Scroll to expand ↓</span>
              <span>01 / 06</span>
            </div>
          </div>
        </section>

        <!-- BEAT 02: CORE DISTINCTION / MENTAL MODEL (PAPER) -->
        <section class="story-band band-paper" data-beat="2">
          <div class="story-stage">
            <div class="story-beat-head">
              <div class="story-kicker-accent">${escapeHTML(beat2Kicker)}</div>
              <h3 class="story-beat-title">${escapeHTML(beat2Headline)}</h3>
            </div>

            ${buildBeat2Body(s, ov)}

            <div class="story-band-foot">
              <span>${escapeHTML(ov.beat2Footer || 'Core mental model')}</span>
              <span>02 / 06</span>
            </div>
          </div>
        </section>

        <!-- BEAT 03: STAT / SIMULATOR / VISUAL (OBSIDIAN) -->
        <section class="story-band band-obsidian" data-beat="3">
          <div class="story-stage">
            <div class="story-kicker-accent">${escapeHTML(beat3Kicker)}</div>
            ${buildBeat3Body(s, ov)}
            <div class="story-band-foot">
              <span>${escapeHTML(ov.beat3Footer || (s.widget?.type === 'sim' ? 'Interactive simulation' : 'Architecture view'))}</span>
              <span>03 / 06</span>
            </div>
          </div>
        </section>

        <!-- BEAT 04: SHIFT & CODE (PAPER) -->
        <section class="story-band band-paper" data-beat="4">
          <div class="story-stage">
            <div class="story-beat-head">
              <div class="story-kicker-accent">${escapeHTML(beat4Kicker)}</div>
              <h3 class="story-beat-title">${escapeHTML(beat4Headline)}</h3>
            </div>

            <div class="story-shift-stack">
              <div class="story-shift-old story-reveal">
                <div class="story-card-kicker">${escapeHTML(beat4OldLabel)}</div>
                <div class="story-shift-text is-struck">${escapeHTML(beat4OldText)}</div>
              </div>
              <div class="story-shift-arrow story-reveal" aria-hidden="true">↓</div>
              <div class="story-shift-new story-reveal story-reveal-delay">
                <div class="story-card-kicker accent">${escapeHTML(beat4NewLabel)}</div>
                <div class="story-shift-text"><span class="story-highlight-wash">${escapeHTML(beat4NewText)}</span></div>
              </div>
            </div>

            <div class="story-code-wrap story-reveal">
              <div class="code-header">
                <div class="code-tabs" role="group" aria-label="Code pattern comparison">
                  <button type="button" class="code-tab ${state.codeMode === 'naive' ? 'is-active is-naive' : ''}" data-story-code-mode="naive">Naive</button>
                  <button type="button" class="code-tab ${state.codeMode === 'prod' ? 'is-active is-prod' : ''}" data-story-code-mode="prod">Production</button>
                </div>
                <div class="code-tools">
                  <button type="button" class="code-copy-btn" id="story-lang-btn">${state.lang === 'py' ? 'Python ⇄ TS' : 'TypeScript ⇄ Py'}</button>
                  <button type="button" class="code-copy-btn" id="story-copy-code-btn">Copy</button>
                </div>
              </div>
              <pre class="code-pre"><code>${highlightCode(codeBlock, state.lang)}</code></pre>
            </div>

            <div class="story-band-foot">
              <span>${escapeHTML(ov.beat4Footer || 'Pattern comparison')}</span>
              <span>04 / 06</span>
            </div>
          </div>
        </section>

        <!-- BEAT 05: COMMON TRAP VS BUILD FIRST (OBSIDIAN) -->
        <section class="story-band band-obsidian" data-beat="5">
          <div class="story-stage">
            <div class="story-beat-head">
              <div class="story-kicker-accent">${escapeHTML(beat5Kicker)}</div>
              <h3 class="story-beat-title light">${escapeHTML(beat5Headline)}</h3>
            </div>

            <div class="story-playbook-stack">
              <div class="story-trap-card story-reveal">
                <div class="story-trap-label">✕ Common Trap</div>
                <p>${formatInline(beat5Trap)}</p>
              </div>
              <div class="story-build-card story-reveal story-reveal-delay">
                <div class="story-build-label">✓ Build First</div>
                <p>${formatInline(beat5Build)}</p>
              </div>
            </div>

            <div class="story-band-foot">
              <span>${escapeHTML(ov.beat5Footer || 'Production reality check')}</span>
              <span>05 / 06</span>
            </div>
          </div>
        </section>

        <!-- BEAT 06: MANTRA + ACTIVE RECALL + NEXT (OBSIDIAN + TERRACOTTA RULE) -->
        <section class="story-band band-obsidian band-outro" data-beat="6">
          <div class="story-stage">
            <div class="story-top-kicker">
              <span class="story-square" aria-hidden="true"></span>
              <span>AI Engineer Shorts · Takeaway</span>
            </div>

            <div class="story-mantra-block story-reveal">
              <div class="story-mantra">
                <span>${escapeHTML(mantra[0])}</span>
                <span>${escapeHTML(mantra[1])}</span>
                <span class="accent">${escapeHTML(mantra[2])}</span>
              </div>
              <p class="story-mantra-sub">${escapeHTML(ov.mantraSub || s.hook)}</p>
            </div>

            <div class="story-quiz-card story-reveal" id="story-quiz-box">
              <div class="quiz-head">
                <span class="quiz-kicker">Active Recall Check</span>
                <span class="quiz-status" id="story-quiz-status">${isMastered ? 'Mastered' : '1-Tap Verify'}</span>
              </div>
              <p class="quiz-q">${formatInline(s.quiz.q)}</p>
              <div class="quiz-options" id="story-quiz-options">
                ${s.quiz.options.map((opt, i) => `
                  <button type="button" class="quiz-opt" data-story-opt="${i}">
                    <span class="quiz-key">${i + 1}</span>
                    <span class="quiz-opt-text">${formatInline(opt)}</span>
                  </button>
                `).join('')}
              </div>
              <div class="quiz-feedback" id="story-quiz-feedback" hidden></div>
            </div>

            <div class="story-next-bar">
              ${nextShort
                ? `<button type="button" class="story-next-btn" id="story-next-bottom-btn">
                     <span>Next: ${String(nextShort.num).padStart(2, '0')} · ${escapeHTML(nextShort.title)} →</span>
                     <span class="story-next-idx">06 / 06</span>
                   </button>`
                : `<button type="button" class="story-next-btn" id="story-finish-btn">
                     <span>Course Complete · Open Roadmap &amp; Mini-Labs →</span>
                     <span class="story-next-idx">43 / 43</span>
                   </button>`}
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  // Mount interactive simulator or diagram inside Beat 03 if present
  const widgetSlot = container.querySelector('#story-widget-slot');
  if (widgetSlot && s.widget) {
    renderWidget(widgetSlot, s.widget);
  }

  // Bind controls
  container.querySelector('#story-open-index-btn')?.addEventListener('click', () => {
    onOpenIndex();
  });
  container.querySelector('#story-poster-toggle')?.addEventListener('click', () => onTogglePosterMode());
  container.querySelector('#story-compact-btn')?.addEventListener('click', () => onSwitchToCompact());
  container.querySelector('#story-prev-btn')?.addEventListener('click', () => onStepShort(-1));
  container.querySelector('#story-next-btn')?.addEventListener('click', () => onStepShort(1));
  container.querySelector('#story-next-bottom-btn')?.addEventListener('click', () => onStepShort(1));
  container.querySelector('#story-finish-btn')?.addEventListener('click', () => ctx.onOpenRoadmap());

  container.querySelectorAll('[data-beat-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = container.querySelector(`[data-beat="${btn.dataset.beatJump}"]`);
      target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  });

  // Update Beat 04 code block in-place so simulators and quiz state stay intact
  const syncStoryCodeUI = () => {
    const preCode = container.querySelector('.story-code-wrap .code-pre code');
    const langBtn = container.querySelector('#story-lang-btn');
    if (preCode) preCode.innerHTML = highlightCode(s.code[state.lang][state.codeMode], state.lang);
    if (langBtn) langBtn.textContent = state.lang === 'py' ? 'Python ⇄ TS' : 'TypeScript ⇄ Py';
    container.querySelectorAll('[data-story-code-mode]').forEach((b) => {
      const mode = b.dataset.storyCodeMode;
      b.classList.toggle('is-active', mode === state.codeMode);
      b.classList.toggle('is-naive', mode === 'naive' && state.codeMode === 'naive');
      b.classList.toggle('is-prod', mode === 'prod' && state.codeMode === 'prod');
    });
  };

  container.querySelectorAll('[data-story-code-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onToggleCodeMode(btn.dataset.storyCodeMode);
      syncStoryCodeUI();
    });
  });
  container.querySelector('#story-lang-btn')?.addEventListener('click', () => {
    onToggleLang();
    syncStoryCodeUI();
  });
  container.querySelector('#story-copy-code-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const textToCopy = s.code[state.lang][state.codeMode].trim();
    let copied = false;
    try {
      await navigator.clipboard.writeText(textToCopy);
      copied = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = textToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch {
        copied = false;
      }
    }
    btn.textContent = copied ? 'Copied ✓' : 'Copy failed';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  });

  container.querySelectorAll('[data-story-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = Number(btn.dataset.storyOpt);
      const isCorrect = onQuizAnswer(s, chosen);
      const opts = container.querySelectorAll('#story-quiz-options .quiz-opt');
      const fb = container.querySelector('#story-quiz-feedback');
      const status = container.querySelector('#story-quiz-status');
      opts.forEach((b, idx) => {
        b.classList.remove('is-correct', 'is-wrong');
        if (idx === s.quiz.answer) b.classList.add('is-correct');
        else if (idx === chosen && !isCorrect) b.classList.add('is-wrong');
      });
      if (status) status.textContent = isCorrect ? 'Mastered' : 'Added to Recall';
      if (fb) {
        fb.className = `quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
        fb.innerHTML = `<strong>${isCorrect ? 'Spot on.' : 'Review this concept.'}</strong> ${formatInline(s.quiz.explain)}`;
        fb.hidden = false;
      }
    });
  });

  // Track active beat dots + scroll-driven fallback for browsers without native CSS view()/scroll()
  const cleanups = [];
  const bands = [...container.querySelectorAll('.story-band')];
  const dots = [...container.querySelectorAll('[data-beat-jump]')];

  const beatObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const beatNum = entry.target.dataset.beat;
          dots.forEach((d) => d.classList.toggle('is-active', d.dataset.beatJump === beatNum));
          entry.target.classList.add('is-in-view');
        }
      }
    },
    { threshold: 0.35 }
  );
  bands.forEach((b) => beatObserver.observe(b));
  cleanups.push(() => beatObserver.disconnect());

  // Fallback for browsers without native scroll-driven view() timeline
  const supportsViewTimeline = CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
  const prefersMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  if (!supportsViewTimeline && prefersMotion) {
    const reveals = [...container.querySelectorAll('.story-reveal')];
    reveals.forEach((el) => el.classList.add('js-reveal-init'));
    const revObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            revObs.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15 }
    );
    reveals.forEach((el) => revObs.observe(el));
    cleanups.push(() => revObs.disconnect());
  }

  // Fallback for top scroll-progress bar when CSS scroll() timeline is unsupported
  if (!CSS.supports('animation-timeline', 'scroll()')) {
    const bar = container.querySelector('#story-scroll-bar');
    const onScroll = () => {
      if (!bar) return;
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / scrollable));
      bar.style.transform = `scaleX(${pct})`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    cleanups.push(() => window.removeEventListener('scroll', onScroll));
  }

  activeScrollCleanup = () => cleanups.forEach((fn) => fn());
}
