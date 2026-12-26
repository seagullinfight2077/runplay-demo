#!/usr/bin/env node
// RunPlay live ingestion pipeline v2 — rewritten per adversarial reviews.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, renameSync, copyFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUTPUT_PATH = resolve(ROOT, 'public/data/live-playbooks.json');
const PREV_PATH = resolve(ROOT, 'public/data/live-playbooks.prev.json');
const CACHE_PATH = resolve(ROOT, 'public/data/live-enrichment-cache.json');
const PROVENANCE_PATH = resolve(ROOT, 'public/data/live-raw-snapshot.json');

const CACHE_VERSION = 3;
const HEAT_FORMULA = 'percentileRank(log10(1+metric), sourcePool) * 100 * exp(-daysAgo / 60)';
const ENRICH_BATCH_SIZE = 8;
const ENRICH_TOP_N = 40;
const LANGS = ['en', 'zh-tw', 'es'];

// ── AI signal detection (word-bounded) ──

const LATIN_AI_KEYWORDS = [
  'AI', 'LLMs?', 'GPTs?', 'ChatGPT', 'Claude', 'Gemini',
  'agents?', 'agentic', 'MCP', 'RAG', 'NLP',
  'OpenAI', 'Anthropic', 'Copilot', 'Codex',
  'diffusion', 'transformers?',
  'machine[\\s-]?learning', 'deep[\\s-]?learning',
  'neural[\\s-]?net(?:works?)?', 'computer[\\s-]?vision',
  'gen[\\s-]?AI', 'generative',
  'Llama', 'Mistral', 'Stable\\s?Diffusion', 'hugging\\s?face',
  'langchain', 'llamaindex',
  'vector\\s?(?:db|database|store)', 'embeddings?',
  'fine[\\s-]?tun(?:e|ing|ed)', 'prompt[\\s-]?engineer(?:ing)?',
  'inference', 'RLHF', 'LoRA', 'quantiz(?:ation|ed?)?',
  'multimodal', 'vision[\\s-]?language',
  'text[\\s-]?to[\\s-]?(?:image|speech|video)',
  'speech[\\s-]?to[\\s-]?text', 'whisper',
  'DALL[\\s-]?E', 'midjourney',
  'ComfyUI', 'automatic1111', 'ollama', 'vllm',
  'TensorRT', 'ONNX', 'MLOps', 'MLflow', 'wandb',
];
const JP_AI_KEYWORDS = '生成AI|人工知能|機械学習|深層学習|大規模言語|自然言語|ファインチューニング';
const AI_SIGNAL_RE = new RegExp(
  LATIN_AI_KEYWORDS.map(k => `\\b(?:${k})\\b`).join('|') + '|' + JP_AI_KEYWORDS,
  'i',
);

// ── Content filters ──

const LISTICLE_RE = /\b(?:top\s+\d+|best\s+\d+\s+(?:AI|tools?|apps?)|curated\s+list|\d{2,}\+\s+(?:AI|tools?|apps?|resources?))\b/i;
const AWESOME_RE = /(?:^|\/)awesome[-_]/i;
const BROAD_GUIDE_RE = /(?:guide|tutorial|handbook|cheatsheet|roadmap|interview|prep|study)\b/i;
const INFRA_TAG_RE = /^(?:gradio|mcp-server|region:.*)$/i;

function isListicle(title) {
  return LISTICLE_RE.test(title || '');
}

function isAwesomeList(title) {
  return AWESOME_RE.test(title || '');
}

function isBroadNonAiGuide(title) {
  return BROAD_GUIDE_RE.test(title || '') && !AI_SIGNAL_RE.test(title || '');
}

function hasAiSignal(title, description, tags) {
  return AI_SIGNAL_RE.test([title, description, ...(tags || [])].join(' '));
}

function hasAiSignalInContent(title, description) {
  return AI_SIGNAL_RE.test(`${title} ${description}`);
}

// ── Category scoring (replaces first-match-wins) ──

const CATEGORY_RULES = [
  {
    name: 'Agents & Automation',
    re: /\b(?:agents?|agentic|autom(?:at\w*|ion)|workflows?|orchestrat\w*|pipelines?|swarm|crew|multi[- ]?agent|MCP|tool[- ]?use|function[- ]?call(?:ing)?|A2A|langchain|langgraph|llamaindex|autogen|dify|n8n|zapier)\b|エージェント|ワークフロー|自動化|オーケストレーション/gi,
  },
  {
    name: 'Coding & Dev',
    re: /\b(?:cod(?:e|ing)|develop(?:er|ment|ing)?|IDE|editor|copilot|codex|cursor|github|gitlab|debug(?:ging)?|compil(?:e|er|ation)|lint(?:er|ing)?|refactor(?:ing)?|SDK|API|CLI|terminal|devtools?|programming|software\s+engineer(?:ing)?|test(?:ing|s)?|CI\/?CD|deploy(?:ment)?|vscode|neovim|emacs)\b|コーディング|開発|テスト|プログラミング|コード/gi,
  },
  {
    name: 'Research & Intelligence',
    re: /\b(?:research(?:er|ing)?|papers?|arxiv|benchmarks?|evaluat\w*|datasets?|models?|train(?:ing|ed)?|fine[- ]?tun(?:e|ing|ed)|pre[- ]?train(?:ed|ing)?|RLHF|LoRA|quantiz\w*|distill\w*|neural|transformers?|diffusion|embed(?:dings?)?|vectors?|RAG|retriev\w*|knowledge|reason(?:ing)?|math\w*|science|safety|alignment|interpret\w*|leaderboard)\b|研究|論文|ベンチマーク|学習/gi,
  },
  {
    name: 'Content & Media',
    re: /\b(?:images?|videos?|audio|music|voice|speech|text[- ]?to|generat(?:e|ion|ive)|creative|art(?:ist)?|design(?:er)?|3D|render(?:ing)?|animat\w*|photo(?:graph)?|illustrat\w*|writ(?:e|er|ing)|blog(?:ging)?|story|translat\w*|subtitl\w*|caption\w*|podcast|stream(?:ing)?|ComfyUI|stable\s?diffusion|DALL[- ]?E|midjourney|suno|udio|face\s?swap|outfit|relight)\b|画像|動画|音声|ビート|音楽/gi,
  },
  {
    name: 'Productivity & Ops',
    re: /\b(?:productiv\w*|chat(?:bot)?|assistant|search(?:ing)?|summar\w*|organiz\w*|notes?|tasks?|manag(?:e|ement|er)|monitor(?:ing)?|observ\w*|infra(?:structure)?|cloud|server(?:less)?|MLOps|scal\w*|optim\w*|dashboard|analytics?|data(?:base)?|warehouse|ETL|scrap(?:e|ing|er)|crawl(?:er|ing)?|schedul\w*|integrat\w*)\b|キャリア|育児|会議/gi,
  },
];

function categorize(title, description, tags) {
  const cleanTags = (tags || []).filter(t => !INFRA_TAG_RE.test(t));
  const content = `${title || ''} ${description || ''}`;
  const tagText = cleanTags.join(' ');

  let best = 'Productivity & Ops';
  let bestScore = 0;

  for (const rule of CATEGORY_RULES) {
    rule.re.lastIndex = 0;
    const contentHits = [...content.matchAll(new RegExp(rule.re.source, rule.re.flags))].length;
    const tagHits = [...tagText.matchAll(new RegExp(rule.re.source, rule.re.flags))].length;
    const score = contentHits * 3 + tagHits;
    if (score > bestScore) {
      bestScore = score;
      best = rule.name;
    }
  }

  return best;
}

// ── Helpers ──

function normalizeUrl(url) {
  if (!url) return '';
  try {
    const u = new URL(url);
    u.hostname = u.hostname.toLowerCase();
    u.hash = '';
    for (const k of Array.from(u.searchParams.keys())) {
      if (/^utm_/i.test(k) || /^(?:fbclid|gclid|mc_[ce]id|_ga)$/i.test(k)) {
        u.searchParams.delete(k);
      }
    }
    u.pathname = u.pathname.replace(/\/+$/, '') || '/';
    return u.toString().replace(/\/$/, '');
  } catch {
    return url.toLowerCase().replace(/\/+$/, '');
  }
}

function normalizeTitle(title) {
  if (!title) return '';
  return title.toLowerCase().replace(/[^a-z0-9　-鿿豈-﫿]/g, '');
}

function isValidDate(s) {
  if (!s) return false;
  return !isNaN(new Date(s).getTime());
}

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function nowISO() {
  return new Date().toISOString();
}

function taipeiISO() {
  const now = new Date(Date.now() + 8 * 3600000);
  const pad = n => String(n).padStart(2, '0');
  return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}T${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}+08:00`;
}

async function safeFetch(url, opts = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
      if ((res.status === 429 || res.status >= 500) && attempt < retries) {
        await new Promise(r => setTimeout(r, 1000 * 2 ** attempt + Math.random() * 500));
        continue;
      }
      return res;
    } catch (e) {
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 1000 * 2 ** attempt + Math.random() * 500));
        continue;
      }
      return { ok: false, status: 0, statusText: e.message, json: async () => null, text: async () => '' };
    }
  }
}

// ── Heat score (percentile normalization per source) ──

function percentileRank(value, sortedValues) {
  const n = sortedValues.length;
  if (n <= 1) return 1.0;
  let below = 0, equal = 0;
  for (const v of sortedValues) {
    if (v < value) below++;
    else if (v === value) equal++;
  }
  return (below + 0.5 * (equal - 1)) / (n - 1);
}

function computeSourceHeat(items, runTimestamp) {
  if (items.length === 0) return;
  const logMetrics = items.map(it => Math.log10(1 + (it.rawMetric.value || 0)));
  const sorted = [...logMetrics].sort((a, b) => a - b);

  for (let i = 0; i < items.length; i++) {
    const pctRank = percentileRank(logMetrics[i], sorted);
    const ts = items[i]._scoringTimestamp;
    const daysAgoVal = ts && isValidDate(ts) ? Math.max(0, (runTimestamp - new Date(ts).getTime()) / 86400000) : 365;
    const recency = Math.exp(-daysAgoVal / 60);
    items[i].heatScore = Math.round(pctRank * 100 * recency * 10) / 10;
  }
}

// ── GitHub token (no shell) ──

function getGitHubHeaders() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'RunPlay-Ingest/1.0' };
  let token = process.env.GITHUB_TOKEN;
  if (!token) {
    try {
      token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf-8', timeout: 5000 }).trim();
    } catch { /* unauthenticated */ }
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

// ── Source: GitHub ──

async function fetchGitHub() {
  const src = { name: 'GitHub', endpoints: [], httpStatus: [], fetchedCount: 0, keptCount: 0, errors: [] };
  const provenance = [];
  const headers = getGitHubHeaders();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const queries = [
    `AI agent pushed:>${thirtyDaysAgo} stars:>50`,
    `MCP server pushed:>${thirtyDaysAgo} stars:>30`,
    `LLM workflow pushed:>${thirtyDaysAgo} stars:>30`,
    `AI automation pushed:>${thirtyDaysAgo} stars:>50`,
    `agentic framework pushed:>${thirtyDaysAgo} stars:>30`,
  ];

  const allRepos = new Map();
  for (const q of queries) {
    const endpoint = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=20`;
    src.endpoints.push(endpoint);
    const res = await safeFetch(endpoint, { headers });
    src.httpStatus.push(res.status);
    if (!res.ok) {
      src.errors.push({ endpoint, status: res.status, error: res.statusText });
      continue;
    }
    let data;
    try { data = await res.json(); } catch (e) {
      src.errors.push({ endpoint, status: res.status, error: `JSON parse: ${e.message}` });
      continue;
    }
    if (!data?.items) continue;
    src.fetchedCount += data.items.length;
    for (const repo of data.items) {
      if (repo.archived) continue;
      if (!repo.description) continue;
      if (!isFiniteNum(repo.stargazers_count)) continue;
      if (!isValidDate(repo.pushed_at)) continue;
      if (allRepos.has(repo.id)) continue;
      if (isAwesomeList(repo.full_name)) continue;
      if (isBroadNonAiGuide(repo.full_name)) continue;
      if (isListicle(repo.description)) continue;
      if (!hasAiSignalInContent(repo.full_name, repo.description)) continue;
      allRepos.set(repo.id, repo);
    }
  }

  const sorted = [...allRepos.values()].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 15);
  src.keptCount = sorted.length;
  const fetchedAt = nowISO();

  const items = sorted.map(r => {
    provenance.push({ nativeId: r.id, title: r.full_name, url: r.html_url, metric: { stars: r.stargazers_count }, timestamp: r.pushed_at });
    return {
      id: `github-${r.id}`,
      source: 'GitHub',
      sourceRegion: 'global',
      kind: 'repository',
      title: r.full_name,
      originalDescription: r.description || '',
      url: r.html_url,
      author: r.owner?.login || '',
      category: null,
      tags: (r.topics || []).slice(0, 10),
      rawMetric: { label: 'stars', value: r.stargazers_count },
      extraMetrics: { forks: r.forks_count, openIssues: r.open_issues_count, watchers: r.watchers_count },
      publishedAt: r.created_at,
      updatedAt: r.pushed_at,
      _scoringTimestamp: r.pushed_at,
      fetchedAt,
      heatScore: 0,
    };
  });

  return { src, items, provenance };
}

// ── Source: Hacker News ──

async function fetchHackerNews() {
  const src = { name: 'Hacker News', endpoints: [], httpStatus: [], fetchedCount: 0, keptCount: 0, errors: [] };
  const provenance = [];
  const queries = ['AI agent', 'AI workflow', 'Show HN AI', 'LLM', 'MCP', 'Claude Code'];
  const allHits = new Map();

  async function fetchWithWindow(daysBack) {
    const cutoff = Math.floor(Date.now() / 1000) - daysBack * 86400;
    for (const q of queries) {
      const nf = `points>40,created_at_i>${cutoff}`;
      const endpoint = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&numericFilters=${encodeURIComponent(nf)}&hitsPerPage=20`;
      src.endpoints.push(endpoint);
      const res = await safeFetch(endpoint);
      src.httpStatus.push(res.status);
      if (!res.ok) {
        src.errors.push({ endpoint, status: res.status, error: res.statusText });
        continue;
      }
      let data;
      try { data = await res.json(); } catch (e) {
        src.errors.push({ endpoint, status: res.status, error: `JSON parse: ${e.message}` });
        continue;
      }
      if (!data?.hits) continue;
      src.fetchedCount += data.hits.length;
      for (const hit of data.hits) {
        if (!allHits.has(hit.objectID)) allHits.set(hit.objectID, hit);
      }
    }
  }

  await fetchWithWindow(60);

  let candidates = [...allHits.values()]
    .filter(h => h.title && h.objectID)
    .filter(h => typeof h.points === 'number' && Number.isFinite(h.points))
    .filter(h => isValidDate(h.created_at))
    .filter(h => hasAiSignalInContent(h.title, h.url || ''))
    .filter(h => !isListicle(h.title));

  if (candidates.length < 10) {
    console.log(`  HN: only ${candidates.length} candidates in 60-day window, widening to 120 days...`);
    await fetchWithWindow(120);
    candidates = [...allHits.values()]
      .filter(h => h.title && h.objectID)
      .filter(h => typeof h.points === 'number' && Number.isFinite(h.points))
      .filter(h => isValidDate(h.created_at))
      .filter(h => hasAiSignalInContent(h.title, h.url || ''))
      .filter(h => !isListicle(h.title));
  }

  const filtered = candidates
    .sort((a, b) => b.points - a.points)
    .slice(0, 12);

  src.keptCount = filtered.length;
  const fetchedAt = nowISO();

  const items = filtered.map(h => {
    const hnUrl = `https://news.ycombinator.com/item?id=${h.objectID}`;
    const externalUrl = h.url || null;
    const canonical = externalUrl || hnUrl;
    provenance.push({ nativeId: h.objectID, title: h.title, url: canonical, metric: { points: h.points }, timestamp: h.created_at });
    return {
      id: `hn-${h.objectID}`,
      source: 'Hacker News',
      sourceRegion: 'global',
      kind: 'discussion',
      title: h.title,
      originalDescription: '',
      url: canonical,
      discussionUrl: hnUrl,
      author: h.author || '',
      category: null,
      tags: [],
      rawMetric: { label: 'points', value: h.points },
      extraMetrics: typeof h.num_comments === 'number' ? { comments: h.num_comments } : {},
      publishedAt: h.created_at,
      updatedAt: h.created_at,
      _scoringTimestamp: h.created_at,
      fetchedAt,
      heatScore: 0,
    };
  });

  return { src, items, provenance };
}

// ── Source: Hugging Face Spaces ──

async function fetchHuggingFace() {
  const src = { name: 'Hugging Face', endpoints: [], httpStatus: [], fetchedCount: 0, keptCount: 0, errors: [] };
  const provenance = [];

  let endpoint = 'https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=30&full=true';
  src.endpoints.push(endpoint);
  let res = await safeFetch(endpoint);
  src.httpStatus.push(res.status);

  if (!res.ok) {
    endpoint = 'https://huggingface.co/api/spaces?sort=likes&direction=-1&limit=30&full=true';
    src.endpoints.push(endpoint);
    res = await safeFetch(endpoint);
    src.httpStatus.push(res.status);
    if (!res.ok) {
      src.errors.push({ endpoint, status: res.status, error: 'HF Spaces failed' });
      return { src, items: [], provenance };
    }
  }

  let data;
  try { data = await res.json(); } catch (e) {
    src.errors.push({ endpoint, status: res.status, error: `JSON parse: ${e.message}` });
    return { src, items: [], provenance };
  }
  if (!Array.isArray(data)) {
    src.errors.push({ endpoint, error: 'HF Spaces returned non-array' });
    return { src, items: [], provenance };
  }

  src.fetchedCount = data.length;
  const fetchedAt = nowISO();

  const kept = data
    .filter(sp => sp.id && isFiniteNum(sp.likes) && isValidDate(sp.lastModified || sp.createdAt))
    .slice(0, 15);

  src.keptCount = kept.length;

  const items = kept.map(sp => {
    const cleanTags = (sp.tags || []).filter(t => !INFRA_TAG_RE.test(t));
    provenance.push({ nativeId: sp.id, title: sp.cardData?.title || sp.id, url: `https://huggingface.co/spaces/${sp.id}`, metric: { likes: sp.likes }, timestamp: sp.lastModified || sp.createdAt });
    return {
      id: `hf-${sp.id.replace(/\//g, '--')}`,
      source: 'Hugging Face',
      sourceRegion: 'global',
      kind: 'space',
      title: sp.cardData?.title || sp.id,
      originalDescription: sp.cardData?.short_description || '',
      url: `https://huggingface.co/spaces/${sp.id}`,
      author: sp.author || sp.id.split('/')[0] || '',
      category: null,
      tags: cleanTags.slice(0, 10),
      rawMetric: { label: 'likes', value: sp.likes },
      extraMetrics: {},
      publishedAt: sp.createdAt || sp.lastModified,
      updatedAt: sp.lastModified || sp.createdAt,
      _scoringTimestamp: sp.lastModified || sp.createdAt,
      fetchedAt,
      heatScore: 0,
    };
  });

  return { src, items, provenance };
}

// ── Source: Dev.to ──

async function fetchDevTo() {
  const src = { name: 'Dev.to', endpoints: [], httpStatus: [], fetchedCount: 0, keptCount: 0, errors: [] };
  const provenance = [];
  const tags = ['ai', 'llm', 'agents', 'machinelearning'];
  const allArticles = new Map();

  for (const tag of tags) {
    const endpoint = `https://dev.to/api/articles?tag=${tag}&top=7&per_page=30`;
    src.endpoints.push(endpoint);
    const res = await safeFetch(endpoint);
    src.httpStatus.push(res.status);
    if (!res.ok) {
      src.errors.push({ endpoint, status: res.status, error: `Tag "${tag}" failed` });
      continue;
    }
    let data;
    try { data = await res.json(); } catch (e) {
      src.errors.push({ endpoint, status: res.status, error: `JSON parse: ${e.message}` });
      continue;
    }
    if (!Array.isArray(data)) continue;
    src.fetchedCount += data.length;
    for (const art of data) {
      if (!allArticles.has(art.id)) allArticles.set(art.id, art);
    }
  }

  const filtered = [...allArticles.values()]
    .filter(a => a.title && a.id)
    .filter(a => isFiniteNum(a.public_reactions_count))
    .filter(a => isValidDate(a.published_at))
    .filter(a => !isListicle(a.title))
    .filter(a => hasAiSignalInContent(a.title, a.description || ''))
    .sort((a, b) => b.public_reactions_count - a.public_reactions_count)
    .slice(0, 15);

  src.keptCount = filtered.length;
  const fetchedAt = nowISO();

  const items = filtered.map(a => {
    provenance.push({ nativeId: a.id, title: a.title, url: a.canonical_url || a.url, metric: { reactions: a.public_reactions_count }, timestamp: a.published_at });
    return {
      id: `devto-${a.id}`,
      source: 'Dev.to',
      sourceRegion: 'global',
      kind: 'article',
      title: a.title,
      originalDescription: a.description || '',
      url: a.canonical_url || a.url,
      author: a.user?.username || '',
      category: null,
      tags: (a.tag_list || []).slice(0, 10),
      rawMetric: { label: 'reactions', value: a.public_reactions_count },
      extraMetrics: {
        ...(typeof a.comments_count === 'number' ? { comments: a.comments_count } : {}),
        ...(typeof a.reading_time_minutes === 'number' ? { readingTime: a.reading_time_minutes } : {}),
      },
      publishedAt: a.published_at,
      updatedAt: a.edited_at || a.published_at,
      _scoringTimestamp: a.published_at,
      fetchedAt,
      heatScore: 0,
    };
  });

  return { src, items, provenance };
}

// ── Source: Zenn.dev ──

async function fetchZenn() {
  const src = { name: 'Zenn', endpoints: [], httpStatus: [], fetchedCount: 0, keptCount: 0, errors: [] };
  const provenance = [];
  const allArticles = new Map();

  for (const page of [1, 2]) {
    const endpoint = `https://zenn.dev/api/articles?order=trending&page=${page}`;
    src.endpoints.push(endpoint);
    const res = await safeFetch(endpoint);
    src.httpStatus.push(res.status);
    if (!res.ok) {
      src.errors.push({ endpoint, status: res.status, error: `Zenn page ${page} failed` });
      continue;
    }
    let data;
    try { data = await res.json(); } catch (e) {
      src.errors.push({ endpoint, status: res.status, error: `JSON parse: ${e.message}` });
      continue;
    }
    const articles = data?.articles || [];
    src.fetchedCount += articles.length;
    for (const a of articles) {
      if (!allArticles.has(a.id)) allArticles.set(a.id, a);
    }
  }

  const filtered = [...allArticles.values()]
    .filter(a => a.title && a.id && a.path)
    .filter(a => isFiniteNum(a.liked_count))
    .filter(a => isValidDate(a.published_at || a.body_updated_at))
    .filter(a => AI_SIGNAL_RE.test(a.title))
    .sort((a, b) => (b.liked_count || 0) - (a.liked_count || 0))
    .slice(0, 15);

  src.keptCount = filtered.length;
  const fetchedAt = nowISO();

  const items = filtered.map(a => {
    provenance.push({ nativeId: a.id, title: a.title, url: `https://zenn.dev${a.path}`, metric: { likes: a.liked_count }, timestamp: a.published_at || a.body_updated_at });
    return {
      id: `zenn-${a.id}`,
      source: 'Zenn',
      sourceRegion: 'japan',
      kind: 'article',
      title: a.title,
      originalDescription: '',
      url: `https://zenn.dev${a.path}`,
      author: a.user?.username || '',
      category: null,
      tags: [],
      rawMetric: { label: 'likes', value: a.liked_count },
      extraMetrics: {},
      publishedAt: a.published_at || a.body_updated_at,
      updatedAt: a.body_updated_at || a.published_at,
      _scoringTimestamp: a.published_at || a.body_updated_at,
      fetchedAt,
      heatScore: 0,
      _lang: 'ja',
    };
  });

  return { src, items, provenance };
}

// ── Union-Find for order-independent deduplication ──

class UnionFind {
  constructor(n) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.rank = Array.from({ length: n }, () => 0);
  }
  find(x) {
    if (this.parent[x] !== x) this.parent[x] = this.find(this.parent[x]);
    return this.parent[x];
  }
  union(x, y) {
    const rx = this.find(x), ry = this.find(y);
    if (rx === ry) return;
    if (this.rank[rx] < this.rank[ry]) this.parent[rx] = ry;
    else if (this.rank[rx] > this.rank[ry]) this.parent[ry] = rx;
    else { this.parent[ry] = rx; this.rank[rx]++; }
  }
}

function dedupeAndFilter(allItems) {
  const validItems = allItems.filter(item => item.title && item.url?.startsWith('https://'));
  const n = validItems.length;
  if (n === 0) return [];

  const uf = new UnionFind(n);
  const urlMap = new Map();
  const titleMap = new Map();

  for (let i = 0; i < n; i++) {
    const nUrl = normalizeUrl(validItems[i].url);
    const nTitle = normalizeTitle(validItems[i].title);

    if (urlMap.has(nUrl)) uf.union(i, urlMap.get(nUrl));
    else urlMap.set(nUrl, i);

    if (nTitle.length > 10) {
      if (titleMap.has(nTitle)) uf.union(i, titleMap.get(nTitle));
      else titleMap.set(nTitle, i);
    }
  }

  const components = new Map();
  for (let i = 0; i < n; i++) {
    const root = uf.find(i);
    if (!components.has(root)) components.set(root, []);
    components.get(root).push(validItems[i]);
  }

  return [...components.values()].map(group => {
    group.sort((a, b) => b.heatScore - a.heatScore || a.source.localeCompare(b.source) || a.id.localeCompare(b.id));
    const winner = { ...group[0] };
    const otherSources = [...new Set(group.slice(1).map(it => it.source).filter(s => s !== winner.source))];
    if (otherSources.length > 0) winner.alsoSeenOn = otherSources;
    return winner;
  });
}

// ── Enrichment validation ──

const SIMPLIFIED_ONLY_RE = /[们这为说时会关键词视频软网络开发应数据库页实现问题让从与选择设计图转换处运输创优简单复杂质环资请响执节层级结构类标签显导链浏览扩语编测试错误调务云]/;

function isNonEmptyStr(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function hasAllLangs(obj) {
  return obj && LANGS.every(l => isNonEmptyStr(obj[l]));
}

function validateEnrichmentEntry(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (!hasAllLangs(entry.title_i18n)) return false;
  if (!hasAllLangs(entry.summary)) return false;
  if (!hasAllLangs(entry.remixPrompt)) return false;

  if (!Array.isArray(entry.remixVariables) || entry.remixVariables.length !== 2) return false;
  if (entry.remixVariables[0]?.key !== 'var1' || entry.remixVariables[1]?.key !== 'var2') return false;

  for (const v of entry.remixVariables) {
    if (!hasAllLangs(v.label)) return false;
    if (!v.defaultValue || typeof v.defaultValue !== 'object') return false;
    if (!LANGS.every(l => isNonEmptyStr(v.defaultValue[l]))) return false;
  }

  for (const l of LANGS) {
    const p = entry.remixPrompt[l];
    if (!p.includes('{{var1}}') || !p.includes('{{var2}}')) return false;
    const phs = new Set((p.match(/\{\{[^}]+\}\}/g) || []));
    if (phs.size !== 2 || !phs.has('{{var1}}') || !phs.has('{{var2}}')) return false;
  }

  const zhTwTexts = [
    entry.title_i18n['zh-tw'], entry.summary['zh-tw'], entry.remixPrompt['zh-tw'],
    ...entry.remixVariables.map(v => v.label['zh-tw']),
    ...entry.remixVariables.map(v => v.defaultValue['zh-tw']),
  ];
  for (const t of zhTwTexts) {
    if (SIMPLIFIED_ONLY_RE.test(t)) return false;
  }

  return true;
}

// ── Grounding check (deterministic, applies to cached and fresh entries) ──

const EN_STOP_WORDS = new Set([
  'the','and','for','with','that','this','from','are','was','has','its',
  'can','will','may','not','but','all','any','been','into','more','most',
  'each','also','than','them','they','what','when','where','which','who',
  'how','our','your','new','use','used','using','one','two','per','via',
  'based','about','over','after','before','between','through','during',
  'without','within','along','across','around','under','above','below',
  'both','other','such','these','those','some','only','just','like',
]);

function isGroundedSummary(summaryEn, title, description, tags) {
  if (!summaryEn || typeof summaryEn !== 'string') return true;
  const evidence = [title || '', description || '', ...(tags || [])].join(' ');
  const latinChars = (evidence.match(/[a-zA-Z]/g) || []).length;
  if (latinChars < 10) return true;
  const evidenceLower = evidence.toLowerCase();
  const summaryWords = (summaryEn.toLowerCase().match(/[a-z]{3,}/g) || [])
    .filter(w => !EN_STOP_WORDS.has(w));
  if (summaryWords.length === 0) return true;
  const novel = summaryWords.filter(w => !evidenceLower.includes(w.slice(0, 4)));
  return novel.length / summaryWords.length <= 0.4;
}

function groundEnrichment(entry, item) {
  if (!entry || !item) return entry;
  if (isGroundedSummary(entry.summary?.en, item.title, item.originalDescription, item.tags)) {
    return entry;
  }
  const fallbackEn = (item.originalDescription && item.originalDescription.trim())
    ? item.originalDescription
    : item.title;
  entry.summary = {
    en: fallbackEn,
    'zh-tw': entry.title_i18n?.['zh-tw'] || null,
    es: entry.title_i18n?.es || null,
  };
  return entry;
}

// ── Enrichment cache ──

function hashKey(url, title, desc, tags) {
  return crypto.createHash('sha256').update(`${url}|${title}|${desc}|${(tags || []).join(',')}`).digest('hex').slice(0, 16);
}

function loadCache() {
  try {
    if (existsSync(CACHE_PATH)) {
      const raw = JSON.parse(readFileSync(CACHE_PATH, 'utf-8'));
      if (raw._version === CACHE_VERSION) {
        const cache = { ...raw };
        delete cache._version;
        return cache;
      }
      console.log('  Cache version mismatch, starting fresh.');
    }
  } catch { /* ignore */ }
  return {};
}

function saveCache(cache) {
  const data = JSON.stringify({ _version: CACHE_VERSION, ...cache }, null, 2);
  const tmpPath = CACHE_PATH + '.tmp';
  writeFileSync(tmpPath, data);
  renameSync(tmpPath, CACHE_PATH);
}

// ── Enrichment via Claude CLI (no shell) ──

function enrichBatch(items) {
  const prompt = `You are a trilingual summarizer producing structured JSON. For each item, produce:
1. "id": same id as given
2. "title_i18n": {"en": English title (keep proper nouns), "zh-tw": Traditional Chinese (Taiwan) title, "es": Spanish title}
3. "summary": {"en": 1-sentence summary, "zh-tw": 1-sentence Traditional Chinese (Taiwan) summary, "es": 1-sentence summary}
4. "remixPrompt": {"en": creative RunPlay prompt with EXACTLY {{var1}} and {{var2}}, "zh-tw": same in Traditional Chinese, "es": same in Spanish}
5. "remixVariables": exactly 2: [{"key":"var1","label":{"en":"...","zh-tw":"...","es":"..."},"defaultValue":{"en":"...","zh-tw":"...","es":"..."}},{"key":"var2","label":{"en":"...","zh-tw":"...","es":"..."},"defaultValue":{"en":"...","zh-tw":"...","es":"..."}}]

CRITICAL RULES:
- Base ALL text ONLY on the provided title, description, and tags. Do NOT use training data or external knowledge.
- If description is empty or very short, paraphrase the title ONLY. Do NOT invent features or capabilities.
- Summaries MUST only describe what is explicitly stated in the title, description, or tags. NEVER add capabilities, features, interfaces, or technical details not present in those fields. Do NOT infer functionality from project names, IDs, or abbreviations.
- Do NOT use phrases like "supports X", "enables Y", "provides Z", "comprehensive", "efficient", "visual", "drag-and-drop" unless those exact words appear in the description or tags.
- zh-tw MUST be Traditional Chinese (Taiwan). NEVER use Simplified Chinese characters.
- Each remixPrompt locale must contain EXACTLY {{var1}} and {{var2}} — no other placeholders.
- Keep proper names untranslated (LangChain, ComfyUI, Claude, etc.).
- Summaries must be natural and crisp. No AI-slop phrases.

Items:
${JSON.stringify(items.map(it => ({ id: it.id, title: it.title, description: it.originalDescription, source: it.source, tags: it.tags })), null, 2)}

Respond with ONLY the JSON array, no markdown fences.`;

  const configDirs = [
    '/home/robin666/.claude-acct2',
    '/home/robin666/.claude',
    '/home/robin666/.claude-work',
  ];

  for (const configDir of configDirs) {
    try {
      const result = execFileSync(
        '/home/robin666/.local/bin/claude',
        ['-p', prompt, '--model', 'claude-opus-4-6', '--output-format', 'json'],
        {
          encoding: 'utf-8',
          timeout: 120000,
          maxBuffer: 10 * 1024 * 1024,
          env: { ...process.env, CLAUDE_CONFIG_DIR: configDir },
        },
      );

      let cleaned = result.replace(/```(?:json)?\s*/g, '').replace(/```\s*/g, '').trim();
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        const match = cleaned.match(/\[[\s\S]*\]/);
        if (match) parsed = JSON.parse(match[0]);
        else throw new Error('Could not parse JSON from CLI output');
      }
      if (parsed?.result) parsed = parsed.result;
      if (typeof parsed === 'string') parsed = JSON.parse(parsed);
      if (!Array.isArray(parsed)) throw new Error('Response is not an array');
      return parsed;
    } catch (e) {
      console.error(`  Enrichment with ${configDir} failed: ${e.message}`);
      continue;
    }
  }
  return null;
}

async function runEnrichment(items) {
  const cache = loadCache();
  const toEnrich = items.slice(0, ENRICH_TOP_N);
  const batches = [];
  for (let i = 0; i < toEnrich.length; i += ENRICH_BATCH_SIZE) {
    batches.push(toEnrich.slice(i, i + ENRICH_BATCH_SIZE));
  }

  const enrichedIds = new Set();

  for (let bi = 0; bi < batches.length; bi++) {
    const batch = batches[bi];
    const uncached = [];

    for (const item of batch) {
      const key = hashKey(item.url, item.title, item.originalDescription, item.tags);
      const cached = cache[key];
      if (cached && validateEnrichmentEntry(cached)) {
        groundEnrichment(cached, item);
        item.title_i18n = cached.title_i18n;
        item.summary = cached.summary;
        item.remixPrompt = cached.remixPrompt;
        item.remixVariables = cached.remixVariables;
        item.enrichmentStatus = 'enriched';
        enrichedIds.add(item.id);
      } else {
        if (cached) delete cache[key];
        uncached.push(item);
      }
    }

    console.log(`  Batch ${bi + 1}/${batches.length}: ${batch.length - uncached.length} cached, ${uncached.length} to enrich`);

    if (uncached.length > 0) {
      const uncachedIds = new Set(uncached.map(it => it.id));
      const results = enrichBatch(uncached);
      if (results && Array.isArray(results)) {
        const seenIds = new Set();
        for (const r of results) {
          if (!r?.id) {
            console.warn('  Rejected response entry: missing id');
            continue;
          }
          if (!uncachedIds.has(r.id)) {
            console.warn(`  Rejected ${r.id}: not in uncached request set`);
            continue;
          }
          if (seenIds.has(r.id)) {
            console.warn(`  Rejected duplicate response for ${r.id}`);
            continue;
          }
          seenIds.add(r.id);
          if (!validateEnrichmentEntry(r)) {
            console.warn(`  Validation failed for ${r.id}`);
            continue;
          }
          const item = items.find(it => it.id === r.id);
          if (!item) continue;
          const entry = { title_i18n: r.title_i18n, summary: r.summary, remixPrompt: r.remixPrompt, remixVariables: r.remixVariables };
          groundEnrichment(entry, item);
          const key = hashKey(item.url, item.title, item.originalDescription, item.tags);
          cache[key] = entry;
          item.title_i18n = entry.title_i18n;
          item.summary = entry.summary;
          item.remixPrompt = entry.remixPrompt;
          item.remixVariables = entry.remixVariables;
          item.enrichmentStatus = 'enriched';
          enrichedIds.add(item.id);
        }
      }
    }
  }

  for (const item of items) {
    if (!item.enrichmentStatus) {
      const isJa = item._lang === 'ja';
      item.title_i18n = { en: isJa ? null : item.title, 'zh-tw': null, es: null };
      item.summary = { en: isJa ? null : (item.originalDescription || item.title), 'zh-tw': null, es: null };
      item.remixPrompt = { en: null, 'zh-tw': null, es: null };
      item.remixVariables = [];
      item.enrichmentStatus = 'pending';
    }
  }

  saveCache(cache);
  const failedCount = toEnrich.length - enrichedIds.size;
  return { enrichedCount: enrichedIds.size, failedCount };
}

// ── Verification ──

function verify(output) {
  const errors = [];
  if (output.totalItems !== output.items.length) {
    errors.push(`totalItems (${output.totalItems}) != items.length (${output.items.length})`);
  }
  if (output.totalItems === 0) errors.push('totalItems is 0');

  const validCats = new Set(['Agents & Automation', 'Coding & Dev', 'Research & Intelligence', 'Content & Media', 'Productivity & Ops']);
  const seenUrls = new Set();

  for (const it of output.items) {
    if (!it.url?.startsWith('https://')) errors.push(`${it.id}: URL not https`);
    if (typeof it.rawMetric?.value !== 'number' || !Number.isFinite(it.rawMetric.value)) errors.push(`${it.id}: bad rawMetric.value`);
    if (!validCats.has(it.category)) errors.push(`${it.id}: invalid category "${it.category}"`);
    const nUrl = normalizeUrl(it.url);
    if (seenUrls.has(nUrl)) errors.push(`${it.id}: duplicate canonical URL`);
    seenUrls.add(nUrl);
  }

  return errors;
}

function atomicWrite(filePath, jsonData) {
  const data = JSON.stringify(jsonData, null, 2);
  const tmpPath = filePath + '.tmp';
  writeFileSync(tmpPath, data);
  if (existsSync(filePath)) {
    try { copyFileSync(filePath, PREV_PATH); } catch { /* ignore */ }
  }
  renameSync(tmpPath, filePath);
}

// ── Self-test ──

if (process.argv.includes('--self-test')) {
  console.log('Running self-tests...\n');
  const tests = [
    ['reject "さようならRails"', !hasAiSignal('さようならRails', '', [])],
    ['reject "Show HN: Airmash – Multiplayer Missile Warfare HTML5 Game"', !hasAiSignal('Show HN: Airmash – Multiplayer Missile Warfare HTML5 Game', '', [])],
    ['accept "AI agent"', hasAiSignal('AI agent', '', [])],
    ['accept "Claude Code"', hasAiSignal('Claude Code', '', [])],
    ['accept "生成AI"', hasAiSignal('生成AI', '', [])],
    ['accept "ChatGPT is great"', hasAiSignal('ChatGPT is great', '', [])],
    ['accept "Using LLM for code"', hasAiSignal('Using LLM for code', '', [])],
    ['reject "Airmash game"', !hasAiSignal('Airmash game', '', [])],
    ['reject "Rails framework"', !hasAiSignal('Rails framework', '', [])],
    ['reject "contain AI inside containAIment"', !hasAiSignal('containAIment', '', [])],
    ['accept "OpenAI GPT-4"', hasAiSignal('OpenAI GPT-4', '', [])],
    ['accept "人工知能"', hasAiSignal('人工知能を使う', '', [])],
    ['accept "genAI tools"', hasAiSignal('genAI tools', '', [])],
    ['awesome-list "user/awesome-tools"', isAwesomeList('user/awesome-tools')],
    ['not awesome "user/great-tools"', !isAwesomeList('user/great-tools')],
    ['broad guide "Snailclimb/JavaGuide"', isBroadNonAiGuide('Snailclimb/JavaGuide')],
    ['not broad "AI-Agent-Guide"', !isBroadNonAiGuide('AI-Agent-Guide')],
  ];

  // Union-find dedupe: 3 transitively linked records must yield 1 winner in all orderings
  {
    const mk = (id, url, title) => ({
      id, source: 'test', url, title, heatScore: 10,
      rawMetric: { label: 'x', value: 1 },
    });
    const r1 = mk('t1', 'https://example.com/a', 'Alpha Project Tool');
    const r2 = mk('t2', 'https://example.com/a', 'Beta Project Tool Here');
    const r3 = mk('t3', 'https://example.com/b', 'Beta Project Tool Here');
    const orderings = [
      [r1, r2, r3], [r1, r3, r2], [r2, r1, r3],
      [r2, r3, r1], [r3, r1, r2], [r3, r2, r1],
    ];
    let allOne = true;
    for (const order of orderings) {
      if (dedupeAndFilter(order).length !== 1) { allOne = false; break; }
    }
    tests.push(['dedupe: 3 transitively linked items -> 1 winner in all orderings', allOne]);
  }

  // Grounding: reject fabricated capability claims
  tests.push([
    'grounding: reject "supports multiple providers" when desc is "The agent platform"',
    !isGroundedSummary('An agent platform that supports multiple LLM providers for building applications', 'langchain', 'The agent platform.', ['python']),
  ]);
  tests.push([
    'grounding: accept summary that paraphrases description',
    isGroundedSummary('The agent engineering platform for orchestrating workflows', 'langchain', 'The agent engineering platform for orchestrating workflows.', []),
  ]);
  tests.push([
    'grounding: skip check for Japanese-only evidence',
    isGroundedSummary('An AI tool for text generation', '生成AIテキストツール', '', []),
  ]);

  let pass = 0, fail = 0;
  for (const [name, ok] of tests) {
    if (ok) { pass++; console.log(`  ✓ ${name}`); }
    else { fail++; console.log(`  ✗ ${name}`); }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
}

// ── Main ──

async function main() {
  console.log('RunPlay Live Ingestion Pipeline v2');
  console.log('===================================\n');

  const runTimestamp = Date.now();
  const provenanceData = {};

  console.log('Fetching sources...');
  const [ghResult, hnResult, hfResult, dtResult, znResult] = await Promise.all([
    fetchGitHub().catch(e => ({ src: { name: 'GitHub', errors: [e.message], httpStatus: [0], fetchedCount: 0, keptCount: 0, endpoints: [] }, items: [], provenance: [] })),
    fetchHackerNews().catch(e => ({ src: { name: 'Hacker News', errors: [e.message], httpStatus: [0], fetchedCount: 0, keptCount: 0, endpoints: [] }, items: [], provenance: [] })),
    fetchHuggingFace().catch(e => ({ src: { name: 'Hugging Face', errors: [e.message], httpStatus: [0], fetchedCount: 0, keptCount: 0, endpoints: [] }, items: [], provenance: [] })),
    fetchDevTo().catch(e => ({ src: { name: 'Dev.to', errors: [e.message], httpStatus: [0], fetchedCount: 0, keptCount: 0, endpoints: [] }, items: [], provenance: [] })),
    fetchZenn().catch(e => ({ src: { name: 'Zenn', errors: [e.message], httpStatus: [0], fetchedCount: 0, keptCount: 0, endpoints: [] }, items: [], provenance: [] })),
  ]);

  const allResults = [ghResult, hnResult, hfResult, dtResult, znResult];
  const sources = [];

  for (const result of allResults) {
    sources.push(result.src);
    provenanceData[result.src.name] = result.provenance;
    console.log(`  ${result.src.name}: fetched=${result.src.fetchedCount} kept=${result.src.keptCount} status=[${result.src.httpStatus.join(',')}]${result.src.errors.length ? ' ERRORS: ' + result.src.errors.map(e => typeof e === 'string' ? e : e.error).join('; ') : ''}`);
  }

  // Compute heat per source BEFORE dedupe
  for (const result of allResults) {
    computeSourceHeat(result.items, runTimestamp);
  }

  const allItems = allResults.flatMap(r => r.items);

  // Global dedupe
  console.log(`\nDeduplicating ${allItems.length} raw items...`);
  let items = dedupeAndFilter(allItems);
  console.log(`  After dedupe: ${items.length} items`);

  // Categorize
  for (const item of items) {
    item.category = categorize(item.title, item.originalDescription, item.tags);
  }

  // Sort by heatScore desc
  items.sort((a, b) => b.heatScore - a.heatScore);

  // Compute finalCount per source after dedupe
  const finalCountMap = {};
  for (const item of items) {
    finalCountMap[item.source] = (finalCountMap[item.source] || 0) + 1;
  }
  for (const src of sources) {
    src.finalCount = finalCountMap[src.name] || 0;
  }

  // Category counts
  const categoryCounts = {};
  for (const item of items) {
    categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
  }

  // Heat calibration data
  const heatCalibration = {};
  for (const result of allResults) {
    if (result.items.length > 0) {
      const vals = result.items.map(it => it.rawMetric.value);
      heatCalibration[result.src.name] = {
        poolSize: result.items.length,
        metricRange: [Math.min(...vals), Math.max(...vals)],
      };
    }
  }

  // Enrichment
  console.log(`\nEnriching top ${Math.min(ENRICH_TOP_N, items.length)} items via Claude CLI...`);
  const enrichResult = await runEnrichment(items);
  console.log(`  Enriched: ${enrichResult.enrichedCount}, Failed: ${enrichResult.failedCount}`);

  // Clean up internal fields
  for (const item of items) {
    delete item._lang;
    delete item._scoringTimestamp;
    if (!item.discussionUrl) delete item.discussionUrl;
    if (!item.alsoSeenOn || item.alsoSeenOn.length === 0) delete item.alsoSeenOn;
  }

  // Build output
  const output = {
    generatedAt: nowISO(),
    generatedAtTaipei: taipeiISO(),
    sources: sources.map(s => ({
      name: s.name,
      endpoints: s.endpoints,
      httpStatus: s.httpStatus,
      fetchedCount: s.fetchedCount,
      keptCount: s.keptCount,
      finalCount: s.finalCount,
      errors: s.errors.length > 0 ? s.errors : undefined,
    })),
    totalItems: items.length,
    categoryCounts,
    heatFormula: HEAT_FORMULA,
    heatCalibration,
    enrichment: {
      status: enrichResult.failedCount === 0 && enrichResult.enrichedCount > 0 ? 'complete' : enrichResult.enrichedCount > 0 ? 'partial' : 'failed',
      model: 'claude-opus-4-6',
      enrichedCount: enrichResult.enrichedCount,
    },
    items,
  };

  // Verify BEFORE writing
  console.log('\n── Verification ──');
  const verifyErrors = verify(output);

  if (verifyErrors.length > 0) {
    console.error('\nVerification FAILED:');
    for (const err of verifyErrors) console.error(`  ✗ ${err}`);
    console.error('\nOutput NOT written. Exiting with error.');
    process.exit(1);
  }

  console.log('  ✓ JSON structure valid');
  console.log(`  ✓ totalItems == items.length (${output.totalItems})`);
  console.log('  ✓ All URLs start with https://');
  console.log('  ✓ All rawMetric.value are finite numbers');
  console.log('  ✓ All categories valid');
  console.log('  ✓ No duplicate canonical URLs');

  // Atomic write (temp + rename, preserve previous snapshot)
  atomicWrite(OUTPUT_PATH, output);
  console.log(`\n✓ Wrote ${OUTPUT_PATH}`);

  // Write provenance
  const provOutput = { generatedAt: output.generatedAt, sources: provenanceData };
  const provTmp = PROVENANCE_PATH + '.tmp';
  writeFileSync(provTmp, JSON.stringify(provOutput, null, 2));
  renameSync(provTmp, PROVENANCE_PATH);
  console.log(`✓ Wrote ${PROVENANCE_PATH}`);

  // Print summary table
  console.log('\n── Summary ──');
  console.log('Source            | HTTP Status  | Fetched | keptCount | finalCount');
  console.log('------------------|--------------|---------|-----------|----------');
  for (const s of output.sources) {
    const name = s.name.padEnd(17);
    const status = `[${s.httpStatus.join(',')}]`.padEnd(13);
    console.log(`${name} | ${status} | ${String(s.fetchedCount).padStart(7)} | ${String(s.keptCount).padStart(9)} | ${String(s.finalCount).padStart(10)}`);
  }
  console.log(`\nTotal items: ${output.totalItems}`);

  console.log('\nCategory distribution:');
  for (const [cat, cnt] of Object.entries(output.categoryCounts)) {
    console.log(`  ${cat}: ${cnt}`);
  }

  console.log(`\nEnrichment: ${output.enrichment.status} (${output.enrichment.enrichedCount} enriched)`);
  console.log(`Generated: ${output.generatedAtTaipei}`);
  console.log('\n✓ Pipeline complete.');
}

main().catch(e => {
  console.error('Pipeline failed:', e);
  process.exit(1);
});
