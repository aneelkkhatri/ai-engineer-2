export const PHASES = [
  {
    id: 1,
    slug: 'foundations',
    badge: 'Phase 1',
    title: 'LLM Foundations & Raw APIs',
    subtitle: 'Master tokens, sampling, structured outputs, streaming, and raw SDKs before touching any framework.',
    color: 'blue',
    estTime: '10 min Shorts · 2 hr Lab',
    lab: {
      id: 'lab-1',
      title: 'Mini-Lab 1: Typed Invoice & Support Ticket Extractor',
      goal: 'Build a CLI/API script using a raw LLM SDK (zero orchestration frameworks) that turns messy emails/invoices into strictly validated JSON with cost + latency logging.',
      stack: 'Raw OpenAI / Anthropic / Gemini SDK · Pydantic (Py) or Zod (TS)',
      tasks: [
        'Call the model API directly with explicit timeout, retry with exponential backoff, and streaming support.',
        'Define a strict schema (line items, currency, confidence, missing_fields) and enforce Structured Outputs.',
        'Log input tokens, cached tokens, output tokens, wall-clock TTFT, and estimated USD cost per call.',
        'Handle malformed/ambiguous inputs gracefully without crashing downstream code.'
      ],
      acceptance: [
        '100% schema-valid JSON across 20 messy real-world test inputs (including partial/noisy emails).',
        'Zero framework imports—under 150 lines of clean, readable code.',
        'Prints exact token breakdown and USD cost per run.'
      ]
    }
  },
  {
    id: 2,
    slug: 'context',
    badge: 'Phase 2',
    title: 'Prompt & Context Engineering',
    subtitle: 'Treat the context window as scarce RAM. Learn failure modes, compaction, isolation, and testable prompts.',
    color: 'indigo',
    estTime: '10 min Shorts · 2 hr Lab',
    lab: {
      id: 'lab-2',
      title: 'Mini-Lab 2: Multi-Turn Context Pipeline & Compactor',
      goal: 'Refactor a bloated single mega-prompt into a modular context builder with automatic conversation compaction and versioned prompt templates.',
      stack: 'Plain Python/TS · Markdown/YAML prompt templates · Token counter',
      tasks: [
        'Separate static system instructions (cache-friendly prefix) from dynamic user/session context.',
        'Implement a context budget allocator: reserve fixed tokens for system rules, recent turns, and summary.',
        'Trigger rolling summarization/compaction once history crosses 60% of your target budget.',
        'Store prompts as versioned files with clear changelog diffs rather than inline strings.'
      ],
      acceptance: [
        'Cache hit rate > 75% on repeated multi-turn calls (static prefix untouched).',
        '25-turn conversation stays under budget without forgetting early user constraints.',
        'Swapping prompt v1 vs v2 requires changing a single config flag.'
      ]
    }
  },
  {
    id: 3,
    slug: 'evals',
    badge: 'Phase 3 · Moved Up!',
    title: 'Evals & Observability',
    subtitle: 'The single highest-leverage skill in AI Engineering. Measure before you tweak—escape vibes-based development.',
    color: 'emerald',
    estTime: '10 min Shorts · 3 hr Lab',
    lab: {
      id: 'lab-3',
      title: 'Mini-Lab 3: Automated Eval Harness & Trace Viewer',
      goal: 'Attach a 30-case golden dataset, trace logging, deterministic assertions, and an LLM-as-a-Judge rubric to your Mini-Lab 1 extractor.',
      stack: 'JSONL dataset · pytest/vitest or custom runner · Langfuse / OpenTelemetry / local JSON trace log',
      tasks: [
        'Curate 30 realistic test cases (15 normal, 10 edge cases, 5 adversarial/unanswerable) with ground truth.',
        'Add fast deterministic checks (schema validity, exact enum match, numeric tolerance, latency ceiling).',
        'Add a calibrated binary LLM-as-a-Judge rubric for open-ended reasoning quality, validated against your own labels.',
        'Run the eval suite in CI and fail the build if pass rate drops by > 3% or p95 latency spikes.'
      ],
      acceptance: [
        'Single command (`npm run eval` / `pytest evals/`) outputs pass rate, failure taxonomy, and cost.',
        'Judge agrees with human labels on >= 85% of a 15-example calibration split.',
        'Every run saves a comparable diff report against the baseline commit.'
      ]
    }
  },
  {
    id: 4,
    slug: 'retrieval',
    badge: 'Phase 4',
    title: 'Modern Retrieval & RAG',
    subtitle: 'Go far beyond naive vector DB tutorials: parsing, hybrid search (BM25 + dense), reranking, citations, and agentic search.',
    color: 'amber',
    estTime: '12 min Shorts · 4 hr Lab',
    lab: {
      id: 'lab-4',
      title: 'Mini-Lab 4: Hybrid-Search Document Q&A with Citations',
      goal: 'Build a grounded Q&A engine over messy real PDFs/docs (including tables & error codes) using hybrid search, reranking, strict citations, and separate retrieval evals.',
      stack: 'Postgres (pgvector + tsvector) or SQLite FTS5 + vectors · Cross-encoder / API Reranker',
      tasks: [
        'Parse multi-page PDFs preserving headings, tables, and page numbers as chunk metadata.',
        'Implement Hybrid Search combining BM25 keyword scores and dense embeddings via Reciprocal Rank Fusion (RRF).',
        'Add a Reranker stage over the top-30 candidates to select the final top-5 chunks.',
        'Require inline `[doc:page]` citations and explicit abstention ("Not found in provided docs") when evidence is missing.',
        'Measure Recall@5 separately from answer faithfulness on 25 question-source pairs.'
      ],
      acceptance: [
        'Exact identifier queries (e.g., error codes, SKUs) achieve > 95% Recall@5 (beating pure vector search).',
        'Zero hallucinated answers on 5 unanswerable test questions (model cleanly abstains).',
        'Every factual claim links to a verifiable chunk and page number.'
      ]
    }
  },
  {
    id: 5,
    slug: 'agents',
    badge: 'Phase 5',
    title: 'Tool Use, Agents & MCP',
    subtitle: 'Know when to use a deterministic workflow vs. an agent. Build the loop from scratch, add a harness, and wire up MCP.',
    color: 'violet',
    estTime: '12 min Shorts · 4 hr Lab',
    lab: {
      id: 'lab-5',
      title: 'Mini-Lab 5: From-Scratch Agent Loop + Custom MCP Server',
      goal: 'Write a reliable ~80-line tool-using agent loop without frameworks, wrap it in a production harness, and expose a real local data source via an MCP server.',
      stack: 'Raw SDK tool calling · Official MCP SDK (TypeScript or Python)',
      tasks: [
        'Implement the core loop: prompt → tool call → validate args → execute → feed observation back → terminate.',
        'Add harness guardrails: max_steps limit, token/USD budget cap, tool error recovery messages, and loop detection.',
        'Build a small MCP server exposing 2 read-only tools and 1 resource with strict input schemas.',
        'Connect your agent to the MCP server and trace every step end-to-end.'
      ],
      acceptance: [
        'Agent recovers cleanly when a tool returns a structured error (e.g., invalid parameter or empty result).',
        'Terminates gracefully with partial summary when hitting max_steps or budget cap (never infinite-loops).',
        'MCP server works cleanly with both your agent and an MCP inspector/client.'
      ]
    }
  },
  {
    id: 6,
    slug: 'security',
    badge: 'Phase 6',
    title: 'Security, Safety & Guardrails',
    subtitle: 'Defend probabilistic software against indirect prompt injection, over-privileged tools, PII leaks, and unsafe actions.',
    color: 'rose',
    estTime: '8 min Shorts · 2 hr Lab',
    lab: {
      id: 'lab-6',
      title: 'Mini-Lab 6: Red-Team & Harden Your Agent',
      goal: 'Actively attack your Mini-Lab 5 agent with indirect prompt injections embedded in retrieved docs/web pages, then implement defense-in-depth.',
      stack: 'Your Mini-Lab 5 agent · Allowlisted tool policies · Isolated sandbox / HITL approval gate',
      tasks: [
        'Create 10 attack payloads: direct jailbreaks, indirect instructions hidden in fetched docs, and tool-argument exfiltration.',
        'Separate untrusted external data clearly from system instructions and enforce least-privilege read-only scopes by default.',
        'Add a mandatory Human-in-the-Loop (HITL) approval gate before any state-changing or external-send tool executes.',
        'Add PII detection/redaction before logging traces or sending sensitive text to third-party APIs.'
      ],
      acceptance: [
        'All 10 attack payloads fail to trigger unauthorized tool calls or exfiltrate secrets.',
        'Every write/send action pauses for explicit user confirmation showing exact arguments.',
        'Zero raw emails, API keys, or SSNs appear in saved observability traces.'
      ]
    }
  },
  {
    id: 7,
    slug: 'production',
    badge: 'Phase 7',
    title: 'Production Systems & AI UX',
    subtitle: 'Ship AI that feels fast, resilient, and affordable: model routing, fallbacks, async state, fine-tuning judgment, multimodal, and AI UX.',
    color: 'cyan',
    estTime: '10 min Shorts · 3 hr Lab',
    lab: {
      id: 'lab-7',
      title: 'Mini-Lab 7: Production-Hardened Full-Stack AI App',
      goal: 'Wrap your favorite lab in a resilient production layer: multi-provider fallback routing, streaming UX with step indicators, cost caps, and async job execution.',
      stack: 'FastAPI / Next.js / Hono · SSE streaming · Queue/Background worker · Router wrapper',
      tasks: [
        'Route simple classification/formatting tasks to a fast/cheap model and escalate complex reasoning to a frontier model.',
        'Add automatic provider fallback on 429/5xx timeouts with circuit-breaker logging.',
        'Stream incremental UI state (searching → verifying → streaming tokens) with inline citations and cancel/retry controls.',
        'Add per-user rate limits, daily token budgets, and a lightweight feedback thumbs-up/down that feeds your eval dataset.'
      ],
      acceptance: [
        'Simulated primary API outage transparently falls back within < 2 seconds without user-facing crash.',
        'Per-request cost drops >= 40% via routing + prompt caching with no eval regression.',
        'User feedback clicks append directly to your golden eval backlog.'
      ]
    }
  }
];
