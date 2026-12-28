# AI Engineer Shorts

A fast, zero-dependency static course website designed for learning production **AI Engineering** quickly and deeply.

## What's Inside
- **7 Phases · 43 Interactive Shorts** (60–80 sec high-signal mental models—with Evals & Observability moved up to Phase 3, Hybrid & Agentic Search in Phase 4, Agents & MCP in Phase 5, Security in Phase 6, and Production Systems in Phase 7).
- **10 Live Interactive Simulators** (Token & Cost Calculator, Temperature/Top-P Sampling Playground, Context Rot Visualizer, Compound Reliability & Pass@k/Pass^k Calculator, Vector vs. BM25 vs. Hybrid Search Playground, Step-by-Step Agent Loop Debugger, MCP Explorer, Indirect Prompt Injection Lab, Model Router & Failover Simulator, and Prompt vs. RAG vs. Fine-Tune Decision Matrix).
- **Naive vs. Production Code Comparisons** with a global **Python / TypeScript** toggle.
- **Active Recall Quizzes + Spaced Review Drill** persisted in `localStorage`.
- **7 Hands-on Mini-Labs** with interactive checklists and copyable Markdown specs.

## Run Locally
Serve the directory with any static server (ES modules require HTTP rather than `file://`):

```bash
python3 -m http.server 8080
# or
npx serve .
```

Then open `http://localhost:8080`.

## Deploy
Because there is no build step or backend, deploy the folder directly to **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or **Vercel**.
