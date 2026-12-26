# RunPlay Live Ingestion Pipeline v2

## Sources

| # | Source | Endpoint | Metric | Region |
|---|--------|----------|--------|--------|
| 1 | GitHub | `api.github.com/search/repositories` (5 AI queries, pushed last 30d) | stars | global |
| 2 | Hacker News | `hn.algolia.com/api/v1/search` (6 AI queries, points>40, created within 60d) | points | global |
| 3 | Hugging Face | `huggingface.co/api/spaces` (trending, full=true) | likes | global |
| 4 | Dev.to | `dev.to/api/articles` (tags: ai, llm, agents, machinelearning; AI signal required in title/description) | reactions | global |
| 5 | Zenn.dev | `zenn.dev/api/articles` (trending, pages 1-2, AI title filter) | likes | japan |

## Filters

- **AI signal**: word-boundary regex (`\b`) on Latin keywords (AI, LLM, GPT, Claude, Gemini, agent(s), MCP, RAG, etc.) plus Japanese terms (生成AI, 人工知能, 機械学習, etc.). Prevents false positives on substrings like "Airmash" or "Rails".
- **Listicle filter**: removes "top N" / "best N tools" roundups.
- **Awesome-list filter**: repos matching `awesome-*` pattern are dropped.
- **Broad guide filter**: educational repos (guide, tutorial, handbook, etc.) without AI signal in their title.
- **Dev.to content filter**: requires AI signal in title or description, not just tags (prevents watercooler posts).
- **Empty/dead**: items without title or URL are dropped.
- **Archived repos** and repos with empty descriptions are skipped.
- **Infra tags**: tags like `mcp-server`, `gradio`, `region:*` are stripped before categorization.
- **Deduplication**: union-find / connected components over normalized canonical URL and normalized title. Items sharing a URL or title (transitively) are grouped regardless of input order. The copy with the higher `heatScore` is kept (tie-break: source name, then id).

## Heat Score Formula (Percentile-Rank Normalization)

```
heatScore = percentileRank(metric, sourcePool) * 100 * exp(-daysAgo / 60)
```

- `percentileRank`: rank of the item's metric within its own source pool (0–1).
- Percentile normalization prevents any single source (e.g., GitHub stars) from dominating the top-N.
- Heat is computed **before** deduplication so duplicates are compared using their true heat.
- Exponential decay (60-day half-life) favors recency.

## HN Recency

HN queries include a `created_at_i` numeric filter set to 60 days ago. If fewer than 10 candidates return, the window widens to 120 days. This prevents stale stories from 2017/2023 from appearing.

## Categories (Scoring-Based)

Each item is scored across all 5 categories. Title/description matches are weighted 3×, tag matches 1×. The highest-scoring category wins. If no category scores above 0, the item defaults to "Productivity & Ops".

1. **Agents & Automation** — agent, workflow, orchestration, pipeline, MCP, multi-agent
2. **Coding & Dev** — code, IDE, copilot, SDK, API, CLI, testing, CI/CD
3. **Research & Intelligence** — research, paper, benchmark, model, training, RAG, embeddings
4. **Content & Media** — image, video, audio, generative, creative, diffusion, text-to-*
5. **Productivity & Ops** — chat, assistant, search, monitoring, MLOps, data, analytics

## Item Schema

```json
{
  "id": "<source>-<nativeId>",
  "source": "GitHub | Hacker News | Hugging Face | Dev.to | Zenn",
  "sourceRegion": "global | japan",
  "kind": "repository | discussion | space | article",
  "title": "original title",
  "originalDescription": "from API",
  "url": "canonical URL",
  "discussionUrl": "HN URL (HN only)",
  "author": "...",
  "category": "one of 5 categories",
  "tags": [],
  "rawMetric": { "label": "stars|points|likes|reactions", "value": 123 },
  "extraMetrics": {},
  "publishedAt": "ISO",
  "updatedAt": "ISO",
  "fetchedAt": "ISO",
  "heatScore": 75.3,
  "title_i18n": { "en": "...", "zh-tw": "...", "es": "..." },
  "summary": { "en": "...", "zh-tw": "...", "es": "..." },
  "remixPrompt": { "en": "...", "zh-tw": "...", "es": "..." },
  "remixVariables": [
    { "key": "var1", "label": {"en":"...","zh-tw":"...","es":"..."}, "defaultValue": {"en":"...","zh-tw":"...","es":"..."} },
    { "key": "var2", "label": {"en":"...","zh-tw":"...","es":"..."}, "defaultValue": {"en":"...","zh-tw":"...","es":"..."} }
  ],
  "enrichmentStatus": "enriched | pending"
}
```

Note: `remixVariables[].defaultValue` is a trilingual object `{en, zh-tw, es}`, not a scalar string.

## Enrichment

Top 40 items are enriched via Claude CLI (`claude-opus-4-6`) with trilingual summaries (en, zh-tw, es) and remix prompt templates. Enrichment is strictly grounded in the item's title, description, and tags — no outside knowledge.

**Validation checks** (items failing any check are retried, then skipped):
- All 3 languages present and non-empty for title_i18n, summary, remixPrompt
- Exactly 2 remixVariables with keys `var1` and `var2`
- Trilingual labels and defaultValue on each variable
- Placeholders `{{var1}}` and `{{var2}}` present in every locale of remixPrompt
- No Simplified Chinese characters in `zh-tw` fields
- **Grounding check**: summary.en is validated against title + originalDescription + tags using word-stem overlap. Summaries introducing >40% novel content words are replaced with the originalDescription (or title as fallback). Applies to both fresh responses and cached entries.

**Strict batch-response handling**: duplicate IDs in a Claude response, or IDs targeting cached/out-of-set items, are rejected and logged (not silently ignored).

**Cache**: versioned (`CACHE_VERSION=3`), keyed by URL + content hash. Invalid entries are evicted on load. Old cache versions are fully invalidated.

**Pending items**: items beyond top 40 get `enrichmentStatus: "pending"` with `summary.en` derived from the original description (or `null` for Japanese-only items where no English description exists).

## Security

- **No shell injection**: all subprocess calls use `execFileSync` with argument arrays (no shell interpolation).
- **Bounded retries**: enrichment retries up to 2 times per item with exponential backoff.
- **GitHub token**: retrieved via `execFileSync('gh', ['auth', 'token'])`.

## Output Files

| File | Description |
|------|-------------|
| `public/data/live-playbooks.json` | Main output (items + metadata) |
| `public/data/live-playbooks.prev.json` | Previous snapshot (preserved on each run) |
| `public/data/live-raw-snapshot.json` | Provenance file: per-source raw API fields for kept candidates |
| `public/data/live-enrichment-cache.json` | Enrichment cache (versioned) |

**Atomic writes**: output is written to a `.tmp` file first. The current live file is *copied* (not moved) to `.prev.json`, then the temp file is renamed over the live path. The live path never disappears, even if the final rename fails.

## Verification

A `verify()` step runs **before** writing the output file. It checks:
- `totalItems === items.length` and `totalItems > 0`
- All URLs are HTTPS
- All `rawMetric.value` are finite numbers
- All categories are from the valid set
- No duplicate canonical URLs

If any check fails, the pipeline exits with code 1 and does not write the output.

## Usage

```bash
npm run ingest              # full pipeline run
node scripts/ingest-live.mjs --self-test   # run unit tests only
```

## Self-Test

`--self-test` runs 21 built-in tests covering:
- AI signal detection (word boundaries, Japanese, false positives)
- Awesome-list filtering
- Broad guide filtering
- Union-find deduplication (3 transitively linked records → 1 winner in all orderings)
- Summary grounding (reject fabricated claims, accept paraphrases, skip Japanese evidence)
