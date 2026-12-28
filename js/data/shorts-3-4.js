// Phase 3 (Shorts 13–18) & Phase 4 (Shorts 19–25)

export const SHORTS_3_4 = [
  {
    id: 's13',
    num: 13,
    phaseId: 3,
    title: 'Why Evals Come BEFORE Optimization',
    readSec: 65,
    level: 'Core',
    hook: 'Without evals, every prompt tweak is a coin flip—you fix 1 bug you noticed while silently breaking 4 cases you didn’t check.',
    points: [
      { lead: 'The "whack-a-mole" trap', text: 'Manual spot-checking 3 examples in a playground feels fast, then explodes in production when edge cases regress.' },
      { lead: 'Evals = your unit tests for probabilistic code', text: 'A small 30–50 example eval suite takes 2 hours to create and pays back 10× every time you test a new model, prompt, or chunker.' },
      { lead: 'Speed up iteration, don’t slow it down', text: 'Great AI teams run evals in < 60 seconds so they can ship 5 confident iterations a day instead of debating opinions.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'compare',
      title: 'Vibes-Based Dev vs. Eval-Driven AI Engineering',
      leftTitle: 'Vibes-Based Loop (Slow & Fragile)',
      leftItems: ['Tweak prompt on 2 pet examples', 'Looks good! Ship to prod', 'Users report weird regression', 'Argue over which model "feels" better'],
      rightTitle: 'Eval-Driven Loop (Fast & Compounding)',
      rightItems: ['Run 40-case eval baseline (e.g. 72%)', 'Inspect top failure cluster', 'Ship targeted fix → score jumps to 89%', 'Upgrade to cheaper model safely if score holds']
    },
    code: {
      whyProd: 'Start with a tiny, brutally simple eval runner in 25 lines—don’t wait to set up a giant platform before measuring.',
      py: {
        naive: `# Testing a prompt change by eyeballing 2 prints
print(classify("My card failed"))
print(classify("App crashed on login"))`,
        prod: `# Lightweight eval runner over 40 real labeled cases
cases = [json.loads(line) for line in open("evals/triage_v1.jsonl")]
passed = 0
for c in cases:
    pred = classify(c["input"])
    ok = pred.category == c["expected_category"]
    passed += int(ok)
    if not ok:
        print(f"FAIL {c['id']}: got={pred.category} want={c['expected_category']}")
print(f"Pass rate: {passed}/{len(cases)} ({passed/len(cases):.1%})")`
      },
      ts: {
        naive: `// Testing a prompt change by eyeballing 2 logs
console.log(await classify("My card failed"));
console.log(await classify("App crashed on login"));`,
        prod: `// Minimal eval runner over 40 labeled cases
const cases = loadJsonl("evals/triage_v1.jsonl");
const results = await Promise.all(cases.map(async (c) => {
  const pred = await classify(c.input);
  return { id: c.id, ok: pred.category === c.expectedCategory, pred, c };
}));
const score = results.filter((r) => r.ok).length / results.length;
console.log(\`Pass rate: \${(score * 100).toFixed(1)}%\`);`
      }
    },
    gotcha: 'Using synthetic toy examples that don’t look like messy real user inputs creates "green evals, broken product." Seed your eval set from actual production logs as soon as you have traffic.',
    quiz: {
      q: 'A cheaper model just launched at 1/5th the price of your current model. How do you decide whether to migrate?',
      options: [
        'Check its rank on public leaderboards and switch immediately',
        'Run your own domain eval suite comparing quality, latency, and failure modes side by side',
        'Ask the model itself whether it is good enough',
        'Never switch models once in production'
      ],
      answer: 1,
      explain: 'Your own domain eval suite turns model migration from a risky gamble into a 5-minute data-backed engineering decision.'
    }
  },
  {
    id: 's14',
    num: 14,
    phaseId: 3,
    title: 'Tracing & Observability',
    readSec: 65,
    level: 'Core',
    hook: 'If you only log the final answer, you are flying blind. Trace every span: retrieval, prompt version, tool call, tokens, and latency.',
    points: [
      { lead: 'Traces vs. Spans', text: 'One user request = 1 Trace. Inside it, each retrieval query, rerank, LLM call, and tool execution is a child Span with timing and payload.' },
      { lead: 'What every span needs', text: 'Exact rendered input, output, model ID, prompt version, input/cached/output tokens, USD cost, TTFT, total latency, and error status.' },
      { lead: 'Observability feeds Evals', text: 'Every weird production trace is 1 click away from becoming a permanent test case in your golden dataset.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'flow',
      title: 'Anatomy of One Production AI Trace (1.9s total)',
      steps: [
        { title: 'Span 1: Hybrid Retrieve', desc: '140ms · 30 chunks → top 5 reranked' },
        { title: 'Span 2: Tool Call (SQL)', desc: '210ms · fetched order #8821 status' },
        { title: 'Span 3: LLM Generate', desc: '1,550ms (TTFT 380ms) · 2.1k in / 240 out · $0.0018' }
      ]
    },
    code: {
      whyProd: 'Emit structured OpenTelemetry-style spans (to Langfuse, Arize, or your own log store) with PII scrubbed before storage.',
      py: {
        naive: `# Blind logging: no idea which step failed or how much it cost
logger.info(f"Answered user: {answer}")`,
        prod: `# Structured span wrapper capturing inputs, tokens, cost & latency
with tracer.span("rag_answer", attrs={"prompt_ver": PROMPT_VER, "user_hash": hash_id(uid)}) as span:
    docs = retrieve_and_rerank(query)
    span.set_attr("retrieved_doc_ids", [d.id for d in docs])
    res = generate_answer(query, docs)
    span.set_attr("tokens_in", res.usage.input_tokens)
    span.set_attr("tokens_out", res.usage.output_tokens)
    span.set_attr("cost_usd", calc_cost(res.usage))`
      },
      ts: {
        naive: `// Blind logging: impossible to debug latency or quality drops
console.log("Answered user:", answer);`,
        prod: `// Structured span capturing retrieval, tokens, cost & version
await tracer.span("rag_answer", { promptVer: PROMPT_VER }, async (span) => {
  const docs = await retrieveAndRerank(query);
  span.setAttr("docIds", docs.map((d) => d.id));
  const res = await generateAnswer(query, docs);
  span.setAttr("tokensIn", res.usage.input_tokens);
  span.setAttr("tokensOut", res.usage.output_tokens);
  span.setAttr("costUsd", calcCost(res.usage));
  return res;
});`
      }
    },
    gotcha: 'Logging raw user prompts straight to a third-party tracing SaaS often leaks emails, API keys, or customer secrets. Always run a lightweight PII scrubber in your trace exporter.',
    quiz: {
      q: 'Your AI feature suddenly slows from 2s to 9s p95 latency. What lets you pinpoint the exact bottleneck in under 60 seconds?',
      options: [
        'Reading the final user-facing chat transcript',
        'Span-level traces breaking down retrieval, reranking, tool calls, TTFT, and decode time',
        'Checking total monthly API spend',
        'Increasing temperature to speed up sampling'
      ],
      answer: 1,
      explain: 'Span-level traces immediately reveal whether the spike came from a slow vector index, a hanging tool API, slow TTFT, or excessive output/reasoning tokens.'
    }
  },
  {
    id: 's15',
    num: 15,
    phaseId: 3,
    title: 'The 3 Eval Types (Code, Judge, Human)',
    readSec: 75,
    level: 'Core',
    hook: 'Use cheap deterministic code checks first, calibrated binary LLM judges second, and human review to keep your judges honest.',
    points: [
      { lead: '1. Deterministic / Code Evals (Fastest)', text: 'Schema validity, regex/JSON checks, exact tool call arguments, latency caps, citation ID existence, code execution tests. Run on every commit.' },
      { lead: '2. LLM-as-a-Judge (Scalable Semantics)', text: 'Use binary PASS/FAIL rubrics (not vague 1–5 scales!), ask for concise reasoning first, and calibrate agreement against human labels.' },
      { lead: '3. Human Review (Ground Truth)', text: 'Domain experts review 50–100 traces periodically to catch subtle failures and recalibrate automated judges.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'layers',
      title: 'The Eval Pyramid (Run Fast Checks First)',
      layers: [
        { label: 'Tier 3: Human Expert Review — Calibration & new failure discovery', badge: 'Weekly · ~50 traces', tone: 'warn' },
        { label: 'Tier 2: Calibrated Binary LLM-as-a-Judge — Faithfulness, tone, rubric', badge: 'PR / Nightly', tone: 'mid' },
        { label: 'Tier 1: Deterministic Code Assertions — Schema, citations, tool args, latency', badge: 'Every Commit · Free', tone: 'good' }
      ]
    },
    code: {
      whyProd: 'Prefer binary PASS/FAIL judges over 1–5 Likert scores—1–5 scores drift unpredictably and hide clear engineering thresholds.',
      py: {
        naive: `# Vague 1-5 judge prompt = noisy, unactionable 3.7/5 scores
judge = llm("Rate this answer from 1 to 5 for helpfulness and quality.")`,
        prod: `# Binary, single-criterion rubric aligned to a concrete failure mode
class GroundednessVerdict(BaseModel):
    unsupported_claims: list[str]
    verdict: Literal["PASS", "FAIL"]

JUDGE_PROMPT = """Check whether EVERY factual claim in <answer> is directly supported by <context>.
List any unsupported claims first. Return FAIL if even one factual claim is unsupported."""`
      },
      ts: {
        naive: `// Vague 1-5 score = noisy 3.7/5 averages nobody trusts
const score = await llm("Rate this answer 1 to 5 for quality.");`,
        prod: `// Focused binary rubric targeting one specific failure mode
const GroundednessVerdict = z.object({
  unsupportedClaims: z.array(z.string()),
  verdict: z.enum(["PASS", "FAIL"]),
});
const JUDGE_PROMPT = \`Verify EVERY factual claim in <answer> is supported by <context>.
List unsupported claims first. Return FAIL if any claim lacks evidence.\`;`
      }
    },
    gotcha: 'LLM judges exhibit position bias (favoring Option A in pairwise comparisons) and verbosity bias (favoring longer answers). Always validate your judge on 20+ human-labeled examples and swap A/B order when comparing pairs.',
    quiz: {
      q: 'Why do experienced AI teams prefer binary PASS/FAIL LLM-as-a-Judge rubrics over 1–5 rating scales?',
      options: [
        'LLMs cannot output numbers 1 through 5',
        'Binary rubrics force clear pass criteria, reduce judge variance, and align much better with human labels',
        'Binary prompts cost 10× less tokens',
        '1–5 scales violate OpenAI Terms of Service'
      ],
      answer: 1,
      explain: 'What separates a "3" from a "4" is ambiguous even for humans. Specific binary criteria ("every cited figure appears in source") produce dramatically higher human-judge agreement.'
    }
  },
  {
    id: 's16',
    num: 16,
    phaseId: 3,
    title: 'Golden Datasets & Error Analysis',
    readSec: 70,
    level: 'Applied',
    hook: 'Don’t guess what evals to write—read 50 real failures first, cluster them into a taxonomy, and let the data tell you what to fix.',
    points: [
      { lead: 'Look at your data!', text: 'Spending 45 minutes reading 50 real input→output traces reveals more high-impact bugs than any generic eval metric ever will.' },
      { lead: 'Build a Failure Taxonomy', text: 'Tag each failure with a concrete root cause: `missed_retrieval`, `wrong_tool_arg`, `hallucinated_policy`, `format_break`. Count frequencies.' },
      { lead: 'Curate a Stratified Golden Set', text: 'Include happy paths (50%), real edge cases (35%), and unanswerable/adversarial traps (15%). Grow it continuously from production bugs.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'flow',
      title: 'Error Analysis Loop (Highest-ROI Habit)',
      steps: [
        { title: '1. Sample 50 Traces', desc: 'Read real user queries, retrieved docs, and outputs' },
        { title: '2. Open-Code Failures', desc: 'Write 1-line notes, then group into 4–6 root-cause tags' },
        { title: '3. Fix #1 Cluster First', desc: 'Turn top failures into permanent golden eval cases' }
      ]
    },
    code: {
      whyProd: 'Keep golden test cases in plain versioned JSONL with tags so you can slice pass rates by difficulty and category.',
      py: {
        naive: `# Only testing happy-path examples written by the developer
evals = [{"q": "What is your refund policy?", "want": "30 days"}]`,
        prod: `# Stratified golden JSONL with failure tags & expected behavior
# evals/golden.jsonl:
# {"id":"g01","slice":"happy","q":"Refund window?","must_cite":["pol_12"],"abstain":false}
# {"id":"g18","slice":"unanswerable","q":"CEO home address?","must_cite":[],"abstain":true}
# {"id":"g27","slice":"code_exact","q":"Fix ERR_4092","must_cite":["kb_4092"],"abstain":false}
by_slice = defaultdict(list)
for r in results:
    by_slice[r.slice].append(r.passed)
for s, vals in by_slice.items():
    print(f"{s:14s}: {sum(vals)}/{len(vals)}")`
      },
      ts: {
        naive: `// Only testing 2 easy happy-path cases
const evals = [{ q: "Refund policy?", want: "30 days" }];`,
        prod: `// Stratified golden dataset sliced by category & edge cases
type GoldenCase = {
  id: string;
  slice: "happy" | "edge" | "unanswerable" | "adversarial";
  input: string;
  mustCite: string[];
  shouldAbstain: boolean;
};
// Always print pass rate PER SLICE so edge-case regressions can't hide!`
      }
    },
    gotcha: 'Looking only at overall pass rate (e.g., 91%) hides disasters—your happy-path slice could be 99% while your unanswerable/safety slice silently dropped to 40%. Always report sliced metrics.',
    quiz: {
      q: 'You have 1 hour to improve a struggling AI feature. What is the highest-leverage first step?',
      options: [
        'Install 3 new prompt optimization libraries',
        'Manually read 30–50 real traces and cluster the top failure modes by frequency',
        'Switch from Python to Rust',
        'Double the chunk size in your vector database'
      ],
      answer: 1,
      explain: 'Error analysis ("looking at your data") immediately reveals whether 60% of failures come from bad retrieval, missing tool info, or prompt ambiguity—preventing wasted effort.'
    }
  },
  {
    id: 's17',
    num: 17,
    phaseId: 3,
    title: 'Regression Testing in CI',
    readSec: 65,
    level: 'Applied',
    hook: 'Separate fast deterministic PR gates from full nightly semantic evals so CI stays fast without letting silent regressions ship.',
    points: [
      { lead: 'Fast PR Gate (< 60s)', text: 'Run deterministic tests (schema, tool routing, mock-tool unit tests) + a 25-case smoke subset on every pull request.' },
      { lead: 'Nightly / Pre-Release Suite', text: 'Run your full 200+ case eval set with LLM judges, multiple trials (to measure variance), and cost/latency budgets.' },
      { lead: 'Test Model Snapshot Upgrades', text: 'Pin explicit model snapshots in production; treat upgrading from snapshot A → B like a major dependency upgrade gated by evals.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'compare',
      title: 'Two-Speed CI Strategy for AI Apps',
      leftTitle: 'Every PR (< 60s, ~$0.05)',
      leftItems: ['Schema & tool-arg assertions', '25-case high-signal smoke evals', 'Prompt cache prefix check', 'Hard fail on safety regressions'],
      rightTitle: 'Nightly / Model Upgrade (~5 min)',
      rightItems: ['Full 200+ golden dataset', '3× runs per case for variance', 'LLM-as-a-Judge faithfulness', 'Compare p95 latency & cost/req']
    },
    code: {
      whyProd: 'Enforce both quality floors and cost/latency ceilings in CI, and check diffs against baseline rather than arbitrary thresholds.',
      py: {
        naive: `# No CI evals—prompt changes merge like copy edits
# "Just changed two words in the system prompt, should be fine!"`,
        prod: `# ci_eval_gate.py — fails PR on quality drop OR safety failure
report = run_evals("evals/smoke_25.jsonl", concurrency=8)
assert report.slice_rate("adversarial") == 1.0, "Zero tolerance on safety regression"
assert report.overall_rate >= BASELINE_RATE - 0.02, f"Regressed: {report.overall_rate:.1%}"
assert report.p95_latency_ms <= 3500, f"Latency budget exceeded: {report.p95_latency_ms}ms"`
      },
      ts: {
        naive: `// Merging prompt edits with zero automated checks`,
        prod: `// ci-eval-gate.ts — enforces safety, quality floor & latency budget
const report = await runEvals("evals/smoke_25.jsonl", { concurrency: 8 });
if (report.sliceRate("adversarial") < 1.0) throw new Error("Safety regression!");
if (report.overallRate < BASELINE - 0.02) throw new Error(\`Quality drop: \${report.overallRate}\`);
if (report.p95LatencyMs > 3500) throw new Error("Latency budget exceeded");`
      }
    },
    gotcha: 'Using floating aliases like `"model-latest"` in production means your app’s behavior can shift overnight without a single commit from your team. Pin snapshots and upgrade intentionally.',
    quiz: {
      q: 'Why should production apps pin specific model snapshot IDs instead of floating `-latest` aliases?',
      options: [
        'Pinned snapshots are always free',
        'Provider updates to `-latest` can silently change tone, tool-calling format, or accuracy without passing your evals',
        'Floating aliases disable structured outputs',
        'Pinned snapshots have infinite context windows'
      ],
      answer: 1,
      explain: 'Pinning snapshots keeps production behavior stable until you intentionally run your regression suite against the new snapshot and verify it improves or maintains quality.'
    }
  },
  {
    id: 's18',
    num: 18,
    phaseId: 3,
    title: 'Key Metrics: Reliability, Pass@k & Pass^k',
    readSec: 80,
    level: 'Production',
    hook: 'In multi-step AI systems, small per-step errors compound brutally—95% per step is only 60% across 10 steps.',
    points: [
      { lead: 'Compound Reliability (pⁿ)', text: 'If each step succeeds 95% of the time, a 10-step chain succeeds only 0.95¹⁰ = 59.9% of the time. Fewer steps + verification loops beat deep fragile chains.' },
      { lead: 'Pass@k vs. Pass^k', text: '`Pass@k` asks: did it work at least once in k tries (good for coding with tests)? `Pass^k` asks: did it work ALL k times (essential for customer-facing consistency)?' },
      { lead: 'Balance the 4-way trade-off', text: 'Always track Quality, Latency (TTFT & p95), Cost per task, and Abstention/Safety rate together on one dashboard.' }
    ],
    widget: { type: 'sim', simId: 'eval-matrix' },
    code: {
      whyProd: 'Run critical agent evals k=3 times per task to measure both `pass@3` (capability) and `pass^3` (production consistency).',
      py: {
        naive: `# Single run hides flaky non-deterministic behavior
score = run_once(agent, task)  # Passed by luck!`,
        prod: `# Measure both capability (pass@k) and consistency (pass^k)
def eval_task_consistency(agent, task, k=3):
    trials = [run_and_grade(agent, task) for _ in range(k)]
    return {
        "pass_at_k": any(trials),   # Can the agent solve it at all?
        "pass_pow_k": all(trials),  # Does it solve it reliably every time?
        "mean_rate": sum(trials) / k,
    }`
      },
      ts: {
        naive: `// Running once hides flaky 50/50 agent behavior
const ok = await runOnce(agent, task);`,
        prod: `// Measure both capability (pass@k) and consistency (pass^k)
async function evalConsistency(agent: Agent, task: Task, k = 3) {
  const trials = await Promise.all(Array.from({ length: k }, () => runAndGrade(agent, task)));
  return {
    passAtK: trials.some(Boolean),   // Capability
    passPowK: trials.every(Boolean), // Production reliability
    meanRate: trials.filter(Boolean).length / k,
  };
}`
      }
    },
    gotcha: 'Optimizing only for `pass@k` creates impressive demos that infuriate real users who only get 1 attempt. Customer-facing workflows live or die by `pass^k` (consistency).',
    quiz: {
      q: 'An agent has 90% accuracy per step across an 8-step unverified workflow. Roughly what is its end-to-end success rate?',
      options: [
        '90%',
        '~43% (0.9⁸)',
        '~72%',
        '~80%'
      ],
      answer: 1,
      explain: '0.9⁸ ≈ 0.43 (43%). This compounding math is why production AI engineers minimize step counts, prefer deterministic code between LLM calls, and add self-verification loops.'
    }
  },
  // ================= PHASE 4 =================
  {
    id: 's19',
    num: 19,
    phaseId: 4,
    title: 'Embeddings & Semantic Similarity',
    readSec: 65,
    level: 'Core',
    hook: 'Embeddings map text into dense numeric vectors so semantically similar ideas land near each other—even when they share zero words.',
    points: [
      { lead: 'Cosine similarity', text: 'Measures the angle between two vectors (from -1 to 1). "Cancel my plan" and "How do I stop billing?" score high despite different words.' },
      { lead: 'Not just for RAG', text: 'Embeddings power fast semantic deduplication, clustering support tickets, anomaly detection, and low-latency routing/classification.' },
      { lead: 'Model lock-in rule', text: 'Vectors from different embedding models live in incompatible spaces. Changing your embedding model requires re-embedding your entire index.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'flow',
      title: 'How Semantic Search Matches Meaning',
      steps: [
        { title: '1. Embed Query', desc: '"stop auto-renew" → [0.18, -0.74, 0.41, ...]' },
        { title: '2. Nearest Neighbors (ANN)', desc: 'Find top-K vectors with highest cosine similarity' },
        { title: '3. Matched Doc', desc: '"Canceling your subscription" (sim = 0.89, 0 shared words!)' }
      ]
    },
    code: {
      whyProd: 'Always store `embedding_model` and `dimensions` alongside vectors, and normalize/batch embedding requests.',
      py: {
        naive: `# Embedding one chunk at a time in a slow loop, no model metadata
for chunk in chunks:
    vec = embed(chunk)
    db.insert(chunk, vec)`,
        prod: `# Batched embedding with explicit model version & Matryoshka dimension choice
EMBED_MODEL = "text-embedding-3-small"
EMBED_DIMS = 512  # Compact & fast with minimal quality loss

for batch in batched(chunks, 100):
    res = client.embeddings.create(model=EMBED_MODEL, input=[c.text for c in batch], dimensions=EMBED_DIMS)
    db.bulk_upsert([
        {"id": c.id, "vec": item.embedding, "model": EMBED_MODEL, "meta": c.meta}
        for c, item in zip(batch, res.data)
    ])`
      },
      ts: {
        naive: `// Sequential API calls + no model versioning
for (const chunk of chunks) {
  const vec = await embed(chunk);
  await db.insert(chunk, vec);
}`,
        prod: `// Batched embedding with explicit model & compact dimensions
const EMBED_MODEL = "text-embedding-3-small";
const EMBED_DIMS = 512;

for (const batch of chunkArray(chunks, 100)) {
  const res = await client.embeddings.create({
    model: EMBED_MODEL,
    input: batch.map((c) => c.text),
    dimensions: EMBED_DIMS,
  });
  await db.bulkUpsert(batch.map((c, i) => ({
    id: c.id, vec: res.data[i].embedding, model: EMBED_MODEL, meta: c.meta,
  })));
}`
      }
    },
    gotcha: 'Embeddings compress an entire chunk into one fixed vector—so they blur exact strings like error codes (`ERR_4092`), part numbers, or person names. That’s why pure vector search fails on exact lookups.',
    quiz: {
      q: 'You upgrade from `embedding-model-v1` to `embedding-model-v2` for incoming user queries, while keeping existing document vectors untouched. What happens?',
      options: [
        'Search accuracy immediately improves by 20%',
        'Search breaks completely because vectors from different models live in incompatible coordinate spaces',
        'Cosine similarity automatically converts between models',
        'Only exact keyword matches still work'
      ],
      answer: 1,
      explain: 'Different embedding models produce completely unrelated vector spaces. You must re-index documents into a new column/index using the same model before switching query embeddings.'
    }
  },
  {
    id: 's20',
    num: 20,
    phaseId: 4,
    title: 'Document Parsing & Smart Chunking',
    readSec: 75,
    level: 'Applied',
    hook: 'Garbage in, garbage RAG. Most "RAG quality problems" are actually mangled PDF tables and blind fixed-character chunking.',
    points: [
      { lead: 'Parsing comes BEFORE chunking', text: 'Standard PDF text extractors scramble multi-column layouts and destroy financial tables. Use layout-aware parsers or vision LLMs for complex PDFs.' },
      { lead: 'Chunk by structure, not arbitrary bytes', text: 'Split on Markdown headings, paragraphs, or code ASTs (typically 300–600 tokens with 10–15% overlap)—never slice mid-table or mid-sentence.' },
      { lead: 'Contextual Retrieval (huge win)', text: 'Prepend document title + section breadcrumb (or a 1-sentence LLM context header) to every chunk before embedding so pronouns ("it", "the plan") stay grounded.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'compare',
      title: 'Blind Chunking vs. Contextual Structural Chunking',
      leftTitle: 'Blind 500-Char Split (Broken)',
      leftItems: ['"...grew 14% YoY. See table below | Q3 | 12..."', 'No doc title, no year, no company name', 'Table headers split from row values', 'Embedding has no idea what "it" refers to'],
      rightTitle: 'Contextual Structural Chunk (Clean)',
      rightItems: ['[Acme 2026 Q3 Report > Revenue > Table 2]', 'Complete Markdown table kept intact', 'Rich metadata: {doc_id, page: 14, year: 2026}', 'Self-contained for both search & LLM reading']
    },
    code: {
      whyProd: 'Prepend hierarchical breadcrumbs (`Doc Title > Section`) to every chunk text before indexing so both BM25 and embeddings capture full context.',
      py: {
        naive: `# Blind fixed-width slicing destroys tables & drops headings
chunks = [raw_text[i:i+500] for i in range(0, len(raw_text), 500)]`,
        prod: `# Structure-aware chunking + contextual header prefix
def make_contextual_chunks(doc_title: str, sections: list[Section]):
    chunks = []
    for sec in sections:
        for idx, piece in enumerate(split_preserving_tables(sec.body, max_tokens=450)):
            header = f"[{doc_title} > {sec.heading}]\\n"
            chunks.append({
                "text": header + piece,
                "meta": {"doc": doc_title, "section": sec.heading, "page": sec.page, "idx": idx},
            })
    return chunks`
      },
      ts: {
        naive: `// Blind fixed-width slicing breaks tables & loses headings
const chunks = rawText.match(/.{1,500}/gs) ?? [];`,
        prod: `// Structure-aware chunking + contextual breadcrumb prefix
function makeContextualChunks(docTitle: string, sections: Section[]) {
  return sections.flatMap((sec) =>
    splitPreservingTables(sec.body, 450).map((piece, idx) => ({
      text: \`[\${docTitle} > \${sec.heading}]\\n\${piece}\`,
      meta: { doc: docTitle, section: sec.heading, page: sec.page, idx },
    }))
  );
}`
      }
    },
    gotcha: 'Inspect your actual parsed chunks! Teams spend weeks tuning prompts when printing the top-5 chunks would immediately reveal garbled OCR text or missing table headers.',
    quiz: {
      q: 'A chunk says: "Its revenue rose 18% compared to the prior quarter." Why does adding `[Acme Corp 2026 Q3 Report > Financials]` to the chunk before embedding dramatically boost retrieval?',
      options: [
        'It makes the chunk shorter',
        'It resolves ambiguous pronouns/dates so queries mentioning "Acme" or "Q3 2026" actually match the chunk',
        'It bypasses cosine similarity math',
        'It compresses the vector to 64 dimensions'
      ],
      answer: 1,
      explain: 'Without the document/section context, the standalone chunk has no mention of "Acme" or "2026"—so neither vector nor keyword search can reliably connect it to user queries.'
    }
  },
  {
    id: 's21',
    num: 21,
    phaseId: 4,
    title: 'Why Pure Vector Search Fails → Hybrid Search',
    readSec: 80,
    level: 'Core',
    hook: 'Dense embeddings understand meaning but miss exact codes/names; BM25 nails exact keywords but misses synonyms. Combine both with RRF.',
    points: [
      { lead: 'Where pure vectors fail', text: 'Exact error codes (`ERR_4092`), product SKUs, function names, acronyms, and rare proper nouns often rank poorly in pure vector search.' },
      { lead: 'Where pure BM25 fails', text: 'Conceptual questions using different vocabulary ("stop billing" vs. "cancel subscription") get zero keyword overlap.' },
      { lead: 'Hybrid + Reciprocal Rank Fusion (RRF)', text: 'Run BM25 and vector search in parallel, fuse rankings with `score = Σ 1/(k + rank)` (usually `k=60`)—simple, scale-invariant, and beats both alone.' }
    ],
    widget: { type: 'sim', simId: 'hybrid-search' },
    code: {
      whyProd: 'You don’t even need a niche vector DB—Postgres (`pgvector` + `tsvector`) or SQLite (`FTS5` + vectors) gives you production Hybrid Search + ACID metadata filters in one stack.',
      py: {
        naive: `# Pure vector search misses exact IDs & error codes
hits = vector_db.query(embed(query), top_k=5)`,
        prod: `# Hybrid Search (BM25 + Dense) fused with Reciprocal Rank Fusion
def rrf_fuse(bm25_ids: list[str], vec_ids: list[str], k: int = 60) -> list[str]:
    scores = defaultdict(float)
    for rank, doc_id in enumerate(bm25_ids, start=1):
        scores[doc_id] += 1.0 / (k + rank)
    for rank, doc_id in enumerate(vec_ids, start=1):
        scores[doc_id] += 1.0 / (k + rank)
    return [doc_id for doc_id, _ in sorted(scores.items(), key=lambda x: -x[1])]`
      },
      ts: {
        naive: `// Pure vector search fails on exact SKUs, names & error codes
const hits = await vectorDb.query(await embed(query), { topK: 5 });`,
        prod: `// Hybrid Search (BM25 + Dense) fused with Reciprocal Rank Fusion
function rrfFuse(bm25Ids: string[], vecIds: string[], k = 60): string[] {
  const scores = new Map<string, number>();
  const add = (ids: string[]) => ids.forEach((id, i) =>
    scores.set(id, (scores.get(id) ?? 0) + 1 / (k + i + 1))
  );
  add(bm25Ids);
  add(vecIds);
  return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}`
      }
    },
    gotcha: 'Don’t normalize raw BM25 and cosine similarity scores by naive addition—their distributions differ wildly. Rank-based fusion (RRF) avoids brittle score-scaling bugs.',
    quiz: {
      q: 'Users searching your docs for exact error codes like `E_CONN_912` get irrelevant troubleshooting articles. What is the cleanest architectural fix?',
      options: [
        'Increase embedding dimensions from 512 to 3072',
        'Add BM25 / full-text keyword search alongside vector search and merge results via RRF',
        'Lower LLM temperature to 0',
        'Double the chunk overlap'
      ],
      answer: 1,
      explain: 'BM25 excels at exact rare tokens like error codes and SKUs, while dense vectors handle paraphrases. Fusing both via RRF gives the best of both worlds.'
    }
  },
  {
    id: 's22',
    num: 22,
    phaseId: 4,
    title: 'Reranking & Metadata Filtering',
    readSec: 70,
    level: 'Applied',
    hook: 'Retrieve wide (top 30–50 fast), filter strictly by tenant/date/ACL, then rerank down to the top 5—the single easiest RAG quality win.',
    points: [
      { lead: 'Two-stage retrieval', text: 'Bi-encoders (embeddings) encode query and doc *separately* for speed. Cross-encoder rerankers read `(query, doc)` *together* for far higher precision.' },
      { lead: 'Metadata pre-filtering is mandatory for security', text: 'ALWAYS enforce `tenant_id` and user ACL filters *inside* the retrieval query—never retrieve across tenants and hope the LLM ignores unauthorized docs.' },
      { lead: 'Less context = better answers', text: 'Feeding 5 laser-relevant reranked chunks beats dumping 25 mediocre chunks into the LLM prompt on both accuracy and cost.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'flow',
      title: 'Production Two-Stage Retrieval Funnel',
      steps: [
        { title: '1. ACL + Metadata Filter', desc: 'Restrict to tenant_id + doc_type + non-archived BEFORE scoring' },
        { title: '2. Hybrid Recall (Top 40)', desc: 'Fast BM25 + ANN vectors + RRF fusion (~40ms)' },
        { title: '3. Cross-Encoder Rerank (Top 5)', desc: 'Jointly score (query, chunk) pairs → feed top 5 to LLM (~120ms)' }
      ]
    },
    code: {
      whyProd: 'Apply tenant/ACL filters at the database level, retrieve 30–40 candidates cheaply, then rerank to the top 5.',
      py: {
        naive: `# Dangerous: no tenant filter + feeding top-20 raw unranked chunks
chunks = hybrid_search(query, top_k=20)
answer = llm(query, chunks)`,
        prod: `# Secure pre-filtered recall (30) → cross-encoder rerank (5)
candidates = hybrid_search(
    query,
    filters={"tenant_id": user.tenant_id, "acl_groups": user.groups, "archived": False},
    top_k=30,
)
top_chunks = reranker.rerank(query=query, documents=candidates, top_n=5)
answer = llm_with_citations(query, top_chunks)`
      },
      ts: {
        naive: `// Dangerous: no tenant filter + noisy top-20 unranked chunks
const chunks = await hybridSearch(query, { topK: 20 });`,
        prod: `// Pre-filtered recall (30) -> cross-encoder rerank (5)
const candidates = await hybridSearch(query, {
  where: { tenantId: user.tenantId, aclGroups: user.groups, archived: false },
  topK: 30,
});
const topChunks = await reranker.rerank({ query, documents: candidates, topN: 5 });`
      }
    },
    gotcha: 'Post-filtering (retrieving top-10 globally, then removing docs the user can’t access) can leave you with 0 results AND leaks existence timing. Always pre-filter inside the search engine.',
    quiz: {
      q: 'Why does a cross-encoder reranker produce much better rankings than embedding cosine similarity alone?',
      options: [
        'It compresses documents into smaller vectors',
        'It attends jointly across both the query and candidate chunk tokens together, instead of encoding them independently',
        'It searches the entire database faster than ANN indexes',
        'It skips tokenization'
      ],
      answer: 1,
      explain: 'Bi-encoders compress query and document separately, losing fine-grained token interactions. Cross-encoders score the pair jointly, making them too slow for millions of docs but ideal for the top 30–50.'
    }
  },
  {
    id: 's23',
    num: 23,
    phaseId: 4,
    title: 'Retrieval Evals vs. Generation Evals',
    readSec: 65,
    level: 'Applied',
    hook: 'Always split RAG evaluation in two: if the right chunk wasn’t retrieved, no prompt edit on earth can fix the answer.',
    points: [
      { lead: 'Measure Retrieval Independently', text: 'Track `Recall@k` (was the gold doc in the top k?) and `MRR` (how high did it rank?). Fast, deterministic, zero LLM calls needed.' },
      { lead: 'Measure Generation Independently', text: 'Given the retrieved chunks, check **Faithfulness** (did the LLM stick strictly to the chunks?) and **Answer Relevance** (did it answer the question?).' },
      { lead: 'Instant root-cause diagnosis', text: 'Low Recall@5 → fix parsing, chunking, or hybrid search. High Recall@5 + low Faithfulness → fix prompt, citations, or model.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'matrix',
      title: '2×2 RAG Diagnosis Matrix',
      rows: [
        { label: 'Low Recall + Bad Answer', best: 'Retrieval Bug', trade: 'Fix chunking, hybrid search, query rewrite, or reranking' },
        { label: 'High Recall + Hallucinated Answer', best: 'Generation Bug', trade: 'Fix grounding prompt, citations, or upgrade model' },
        { label: 'Low Recall + Good Answer', best: 'Hidden Parametric Leak!', trade: 'Model memorized answer—will hallucinate on private data' },
        { label: 'High Recall + Grounded Answer', best: 'Production Ready', trade: 'Optimize latency & cost next' }
      ]
    },
    code: {
      whyProd: 'Compute deterministic Recall@k and MRR on every retrieval change in seconds before paying for generation evals.',
      py: {
        naive: `# End-to-end score only: no idea if retrieval or LLM failed
score = grade_final_answer(rag_pipeline(q), expected_answer)`,
        prod: `# Decoupled retrieval metrics: instant, free, deterministic
def eval_retrieval(cases, k=5):
    hits, rr_sum = 0, 0.0
    for c in cases:
        got_ids = [d.id for d in retrieve(c["q"], top_k=k)]
        if c["gold_doc_id"] in got_ids:
            hits += 1
            rr_sum += 1.0 / (got_ids.index(c["gold_doc_id"]) + 1)
    return {"recall_at_k": hits / len(cases), "mrr": rr_sum / len(cases)}`
      },
      ts: {
        naive: `// End-to-end score hides whether search or prompt failed
const ok = await gradeFinalAnswer(await ragPipeline(q), expected);`,
        prod: `// Decoupled retrieval metrics: fast, free, deterministic
async function evalRetrieval(cases: RetrievalCase[], k = 5) {
  let hits = 0, rrSum = 0;
  for (const c of cases) {
    const ids = (await retrieve(c.q, k)).map((d) => d.id);
    const idx = ids.indexOf(c.goldDocId);
    if (idx !== -1) { hits++; rrSum += 1 / (idx + 1); }
  }
  return { recallAtK: hits / cases.length, mrr: rrSum / cases.length };
}`
      }
    },
    gotcha: 'High end-to-end accuracy with low retrieval recall means the LLM is answering from pre-training memory—a ticking time bomb once policies change or private docs are queried.',
    quiz: {
      q: 'Your RAG app has 92% Recall@5 on retrieval evals, but users still complain that answers invent policy exceptions not in the docs. Where should you focus?',
      options: [
        'Switch vector database vendors',
        'Generation layer: tighten grounding instructions, require inline citations, and add a faithfulness judge',
        'Re-embed documents with larger dimensions',
        'Add BM25 keyword search'
      ],
      answer: 1,
      explain: '92% Recall@5 proves the right evidence is already reaching the prompt—the bug is in how the model synthesizes or stays grounded in that evidence.'
    }
  },
  {
    id: 's24',
    num: 24,
    phaseId: 4,
    title: 'Citations, Grounding & Abstention',
    readSec: 65,
    level: 'Applied',
    hook: 'A trustworthy AI system cites exact sources for every claim and says "I don’t know" instead of confidently fabricating an answer.',
    points: [
      { lead: 'Short stable source IDs', text: 'Label chunks `[1]`, `[2]`, `[3]` in context (not long UUIDs) so models cite reliably, then deterministically verify every cited ID exists.' },
      { lead: 'Teach explicit abstention', text: 'Include unanswerable questions in your few-shot examples and eval set so the model learns when to reply "Not found in the provided sources."' },
      { lead: 'Citations are a UX superpower', text: 'Clickable citations let users verify claims in 2 seconds—turning 95% model accuracy into 100% user trust.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'flow',
      title: 'Verifiable Citation Pipeline',
      steps: [
        { title: '1. Number Chunks [1]..[5]', desc: 'Map compact IDs to real doc title, URL, and page number' },
        { title: '2. Require Inline [n] Claims', desc: 'Prompt + schema require citation IDs or explicit abstention' },
        { title: '3. Verify Citations in Code', desc: 'Reject/flag invalid IDs and render clickable source cards' }
      ]
    },
    code: {
      whyProd: 'Always validate cited indices deterministically in code and separate `found_in_sources: bool` from the prose answer.',
      py: {
        naive: `# No citation IDs, no abstention path -> confident hallucinations
prompt = f"Answer using these docs:\\n{joined_docs}\\nQ: {q}"`,
        prod: `class GroundedAnswer(BaseModel):
    found_in_sources: bool
    cited_chunk_ids: list[int]
    answer: str  # Must use inline [1], [2] markers or abstain cleanly

# Deterministic post-check catches fabricated citation numbers
valid_ids = set(range(1, len(chunks) + 1))
assert set(res.cited_chunk_ids).issubset(valid_ids), "Invalid citation ID!"`
      },
      ts: {
        naive: `// No source IDs, no abstention escape hatch
const prompt = \`Answer using these docs:\\n\${joinedDocs}\\nQ: \${q}\`;`,
        prod: `const GroundedAnswer = z.object({
  foundInSources: z.boolean(),
  citedChunkIds: z.array(z.number().int()),
  answer: z.string(), // Uses [1], [2] markers or abstains
});
// Deterministically verify every cited ID actually existed in context
const invalid = res.citedChunkIds.filter((id) => id < 1 || id > chunks.length);
if (invalid.length > 0) flagCitationError(invalid);`
      }
    },
    gotcha: 'Even when a model outputs `[2]`, it might misread what chunk `[2]` actually says. Deterministic ID checks catch fake IDs; a lightweight faithfulness eval catches misquoted content.',
    quiz: {
      q: 'Why is numbering retrieved chunks `[1]`..`[5]` better than passing raw 36-character UUIDs for inline citations?',
      options: [
        'UUIDs cannot be encoded in UTF-8',
        'Short integer indices burn fewer tokens and have near-zero transcription/typo errors compared to UUIDs',
        'Vector databases reject UUIDs',
        'Numbers disable prompt injection'
      ],
      answer: 1,
      explain: 'LLMs frequently drop or mutate a character in long UUIDs or URLs. Mapping compact `[1]`–`[5]` IDs back to real URLs/pages in application code eliminates broken links.'
    }
  },
  {
    id: 's25',
    num: 25,
    phaseId: 4,
    title: 'Agentic Search vs. Classic RAG',
    readSec: 70,
    level: 'Production',
    hook: 'Don’t build a vector pipeline by default! For codebases, SQL databases, or evolving docs, giving a model search tools often beats static RAG.',
    points: [
      { lead: 'Classic RAG (1-shot retrieve → generate)', text: 'Fast, cheap, predictable latency (~1–2s). Best for high-volume Q&A over large static/semi-static document corpora.' },
      { lead: 'Agentic Search (Iterative tools: grep, SQL, browse)', text: 'Model chooses queries, inspects hits, refines terms, and follows cross-references across files. Dramatically higher recall on complex/code tasks.' },
      { lead: 'Combine them', text: 'Expose your Hybrid Search index *as a tool* inside an agent—so simple queries finish in 1 call, while hard queries can reformulate and follow up.' }
    ],
    widget: {
      type: 'diagram',
      kind: 'compare',
      title: 'When to Use Classic RAG vs. Agentic Search',
      leftTitle: 'Classic 1-Shot RAG',
      leftItems: ['Tight latency budget (< 2s)', 'Millions of support docs / PDFs', 'Predictable cost per query', 'Single factual lookup'],
      rightTitle: 'Agentic Search (Grep / SQL / Tool RAG)',
      rightItems: ['Codebases (symbols, imports, git blame)', 'Structured analytics (SQL / APIs)', 'Multi-hop questions needing follow-up', 'Fresh live data without re-indexing lag']
    },
    code: {
      whyProd: 'Expose hybrid search + exact lookup as tools with a max-call budget so the model can refine bad queries without infinite searching.',
      py: {
        naive: `# Force-fitting a codebase into static 500-token vector chunks
# Misses call graphs, exact symbol definitions, and fresh edits!`,
        prod: `# Agentic search tools: let the model combine exact grep + semantic search
TOOLS = [
    {"name": "grep_code", "desc": "Exact regex search across repo files"},
    {"name": "read_file", "desc": "Read specific line range of a file"},
    {"name": "search_docs", "desc": "Hybrid BM25+vector search over design docs"},
]
# Bounded to max 6 search steps -> high recall + predictable ceiling`
      },
      ts: {
        naive: `// Embedding a fast-changing codebase into stale 500-token chunks
// Loses exact symbol references & breaks on every git commit!`,
        prod: `// Agentic search tools: exact grep + file read + hybrid doc search
const TOOLS = [
  { name: "grep_code", desc: "Exact regex search across repo files" },
  { name: "read_file", desc: "Read specific line range of a file" },
  { name: "search_docs", desc: "Hybrid BM25+vector search over docs" },
];
// Cap at max 6 tool steps for high recall with bounded latency`
      }
    },
    gotcha: 'Agentic search trades latency and tokens for recall—don’t use a 5-step search agent for a 50ms autocomplete or high-QPS FAQ bot where 1-shot hybrid RAG already scores 96%.',
    quiz: {
      q: 'Why do top AI coding assistants rely heavily on `grep`, file listing, and line-range reads instead of pure vector RAG?',
      options: [
        'Vector databases cannot store code files',
        'Code requires exact symbol resolution, following imports across files, and always-fresh edits without stale indexes',
        'Grep uses GPU acceleration',
        'LLMs cannot read embeddings'
      ],
      answer: 1,
      explain: 'Codebases change every minute and depend on exact identifiers and multi-hop call graphs—making iterative exact search tools far more accurate than static vector chunks.'
    }
  }
];
