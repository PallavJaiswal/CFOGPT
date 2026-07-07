# CFOGPT — statistics-first FP&A analysis

Upload financial data and get real statistically-detected anomalies (z-score & IQR),
root-cause drill-down, ranked top/bottom performers, and AI-written executive
commentary.

## What's real vs AI-generated
- **Data cleaning, anomaly detection, performer ranking** — plain TypeScript, computed from your actual numbers (`lib/stats.ts`). No AI involved.
- **Executive summary, root-cause explanations, recommendations, chat answers** — generated live by an LLM, grounded in the stats above (`app/api/analyze`, `app/api/chat`).

## Two AI providers — pick one per environment
The API routes go through a single switch in `lib/ai.ts` so a different model can run
locally than what's deployed publicly:

| Environment | Provider | Why |
|---|---|---|
| Your machine (`.env.local`) | Anthropic (Claude) | Best output quality, your own paid key |
| Public demo (Vercel) | Groq | Free tier, so a public link never spends your Anthropic credits or needs that key at all |

Selection logic (`resolveProvider()` in `lib/ai.ts`): if `AI_PROVIDER` is set, it wins;
otherwise Anthropic is used when `ANTHROPIC_API_KEY` is present, and Groq otherwise.
So the safe default for a public deployment is: **don't set `ANTHROPIC_API_KEY` or
`AI_PROVIDER` there at all — only `GROQ_API_KEY`.** Your Anthropic key then only ever
exists in your local `.env.local`, which is git-ignored and never pushed to GitHub.

## Setup (step by step)

### 1. Open the project in VS Code
Unzip this folder, then in VS Code: **File → Open Folder** → select `cfogpt-web`.

### 2. Open a terminal in VS Code
**Terminal → New Terminal** (top menu).

### 3. Install dependencies
```
npm install
```
This downloads all the packages the project needs. Takes 1-2 minutes.

### 4. Add an API key
1. Copy `.env.local.example` to a new file named `.env.local` in the project folder.
2. For local dev with Claude: get a key at https://console.anthropic.com/settings/keys and paste it into `ANTHROPIC_API_KEY`.
3. (Optional — only needed to test the Groq path locally) get a free key at https://console.groq.com/keys and paste it into `GROQ_API_KEY`.
4. Save the file. `.env.local` is already in `.gitignore` — it will never be committed to GitHub.

### 5. Run it locally
```
npm run dev
```
Open http://localhost:3000 in your browser. Click "Open the app" → "Use the built-in sample" to see the full flow immediately, no upload needed.

## Project structure
```
app/
  page.tsx             landing page
  upload/page.tsx      CSV upload (incl. drag-and-drop) + sample data
  report/page.tsx      dashboard: KPIs, anomalies, performers, AI insights, chat, scenario, export
  api/analyze/route.ts server-side call to the AI provider for executive commentary
  api/chat/route.ts    server-side call to the AI provider for Q&A
components/
  theme.tsx            dark/light ThemeProvider + toggle (dark is the default)
lib/
  ai.ts                Anthropic/Groq provider switch used by both API routes
  stats.ts             data cleaning + z-score/IQR anomaly detection + ranking (pure TypeScript)
  sample-data.ts       synthetic demo dataset with injected anomalies
  chart-colors.ts      theme-aware chart palette (dark/light)
  types.ts             shared TypeScript types
```

## Deploying to Vercel (to get a live link for your resume/portfolio)
1. Push this project to a new GitHub repo (VS Code has a built-in "Publish to GitHub" button in the Source Control tab)
2. Go to https://vercel.com → "Add New Project" → import that GitHub repo
3. In the Vercel project settings, add **only** an Environment Variable named `GROQ_API_KEY` = your free Groq key. Do not add `ANTHROPIC_API_KEY` or `AI_PROVIDER` here — leaving those unset keeps the public deployment on Groq and keeps your Anthropic key strictly local.
4. Deploy. Vercel gives you a live `.vercel.app` URL.

## Sample dataset
`lib/sample-data.ts` generates 288 rows (4 regions x 3 categories x 12 months) with
four intentionally injected anomalies — a regional demand shock, a marketing spend
spike, a cost overrun, and a promo surge — so the anomaly detector always has
something real to find on first run.

## Uploading your own data
Accepted formats: CSV, TSV, and Excel (`.xlsx` / `.xls`).
Columns required: `date,region,category,revenue,budget,expenses,marketing`
(marketing is optional). One row per region/category/month, revenue and budget
in the same unit (e.g. millions).
