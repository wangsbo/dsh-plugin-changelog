/**
 * Host half of dsh-plugin-changelog.
 *
 * Reads what changed in an installed plugin for its detail page. The browser
 * half only renders the JSON this route returns; every network read happens
 * here through the Host's fetch, which the profile's network proxy wraps.
 *
 * Sources: a changelog shipped inside the installed package, the changelog
 * inside the target npm version's package files, the repository's CHANGELOG
 * (jsDelivr GitHub hosts, GitHub raw mirrors, raw.githubusercontent.com), and
 * GitHub Releases (mirrors, then api.github.com). Remote lookups race several
 * candidate sources in parallel; the first success is returned while the
 * others keep running and only record their timing. Nothing is written,
 * installed or cached on disk.
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'

export const name = 'dsh-plugin-changelog'
export const inject = ['webServer', 'pluginManager']

export const NOTES_PATH = '/api/dsh-plugin-changelog/notes'

const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/
const PACKAGE_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i
const CACHE_TTL = 10 * 60 * 1000
const CACHE_LIMIT = 100
const MAX_FILE_BYTES = 512 * 1024
const MAX_BODY_CHARS = 60000
const MAX_TOTAL_CHARS = 180000
const cache = new Map()
const inflight = new Map()

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function profileDirectory() {
  if (process.env.DSH_PROFILE_DIR) return process.env.DSH_PROFILE_DIR
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  return join(home, 'profiles', process.env.DSH_PROFILE || 'desktop')
}

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

function parseVersion(value) {
  const clean = String(value).trim().replace(/^v/i, '').split('+')[0]
  const dash = clean.indexOf('-')
  const core = (dash === -1 ? clean : clean.slice(0, dash)).split('.').map(part => Number(part) || 0)
  const pre = dash === -1 ? null : clean.slice(dash + 1).split('.')
  return { core, pre }
}

/** SemVer comparison that also accepts build metadata; returns -1, 0 or 1. */
export function compareVersions(a, b) {
  const x = parseVersion(a)
  const y = parseVersion(b)
  for (let i = 0; i < 3; i++) {
    const delta = (x.core[i] || 0) - (y.core[i] || 0)
    if (delta !== 0) return delta > 0 ? 1 : -1
  }
  if (!x.pre && !y.pre) return 0
  if (!x.pre) return 1
  if (!y.pre) return -1
  const length = Math.max(x.pre.length, y.pre.length)
  for (let i = 0; i < length; i++) {
    const p = x.pre[i]
    const q = y.pre[i]
    if (p === undefined) return -1
    if (q === undefined) return 1
    const pn = /^\d+$/.test(p)
    const qn = /^\d+$/.test(q)
    if (pn && qn) { const d = Number(p) - Number(q); if (d !== 0) return d > 0 ? 1 : -1 }
    else if (pn) return -1
    else if (qn) return 1
    else if (p !== q) return p > q ? 1 : -1
  }
  return 0
}

function versionFromTag(tag) {
  const matches = String(tag || '').match(/\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/g)
  return matches && matches.length > 0 ? matches[matches.length - 1] : null
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

/** Resolve with `fallback` when `promise` takes longer than `timeoutMs`, even if it cannot be cancelled. */
function withTimeout(promise, timeoutMs, fallback) {
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => { if (!settled) { settled = true; resolve(fallback) } }, timeoutMs)
    promise.then((value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }, (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(error)
    })
  })
}

/**
 * Fetch with a hard deadline. The profile's network proxy wraps fetch and may
 * not honour the abort signal, so the timeout races the request instead of
 * relying on it; the signal is still passed for the transports that do.
 */
async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController()
  let timer
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error('timeout'))
    }, timeoutMs)
  })
  try {
    return await Promise.race([
      fetch(url, { ...options, signal: controller.signal, redirect: 'follow' }),
      expired,
    ])
  } finally {
    clearTimeout(timer)
  }
}

async function fetchText(url, timeoutMs = 8000, maxBytes = MAX_FILE_BYTES) {
  try {
    const res = await fetchWithTimeout(url, {
      headers: { 'User-Agent': 'dsh-plugin-changelog', Accept: '*/*' },
    }, timeoutMs)
    if (!res.ok) {
      try { await res.arrayBuffer() } catch { /* ignore */ }
      return { ok: false, status: res.status }
    }
    const declared = Number(res.headers.get('content-length') ?? 0)
    if (declared > maxBytes * 4) return { ok: true, status: res.status, text: '' }
    const text = await res.text()
    return { ok: true, status: res.status, text: text.length > maxBytes ? text.slice(0, maxBytes) : text }
  } catch (error) {
    return { ok: false, status: 0, error: messageOf(error) }
  }
}

async function fetchJson(url, timeoutMs = 8000, maxBytes = 1024 * 1024) {
  const fetched = await fetchText(url, timeoutMs, maxBytes)
  if (!fetched.ok) return fetched
  try {
    return { ok: true, status: fetched.status, data: JSON.parse(fetched.text) }
  } catch {
    return { ok: false, status: 0 }
  }
}

// ---------------------------------------------------------------------------
// Changelog parsing
// ---------------------------------------------------------------------------

const VERSION_IN_HEADING = /(?:^|[\s\[(（]|v)(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?=$|[\s\])）—–\-:：,，])/

/** Split a CHANGELOG into `{ version, date, body }` entries, newest sections kept in source order. */
export function parseChangelog(text) {
  const source = String(text || '').replace(/\r\n?/g, '\n')
  const rows = source.split('\n')
  const entries = []
  let current = null
  let level = 0
  const flush = () => {
    if (!current) return
    const body = current.body.join('\n').trim()
    if (body.length > 0) entries.push({ version: current.version, date: current.date, body })
    current = null
  }
  for (const raw of rows) {
    const line = raw.trim()
    const heading = /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line)
    if (heading) {
      const content = heading[2]
      const found = VERSION_IN_HEADING.exec(content)
      if (found) {
        flush()
        const dateMatch = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(content)
        current = { version: found[1], date: dateMatch ? dateMatch[1] : null, body: [] }
        level = heading[1].length
        continue
      }
      if (current && heading[1].length <= level) { flush(); continue }
    }
    if (current) current.body.push(raw)
  }
  flush()
  const seen = new Set()
  return entries.filter((entry) => {
    if (seen.has(entry.version)) return false
    seen.add(entry.version)
    return true
  })
}

/** Pick the Chinese or English section of a multi-language release note. */
function pickReleaseLanguage(body, lang) {
  const text = String(body || '')
  if (!text) return ''
  // deepseek-harness style: <h3 id="cn-vX">…</h3> / <h3 id="en-vX">…</h3>
  const htmlMarks = [...text.matchAll(/<h3[^>]*\bid=[\x22\x27](cn|zh|en)[^\x22\x27]*[\x22\x27][^>]*>/gi)]
  if (htmlMarks.length > 0) {
    const wanted = lang === 'zh' ? /^(?:cn|zh)/i : /^en/i
    const index = htmlMarks.findIndex(match => wanted.test(match[1]))
    if (index >= 0) {
      const start = htmlMarks[index].index
      const end = index + 1 < htmlMarks.length ? htmlMarks[index + 1].index : text.length
      return text.slice(start, end).trim()
    }
  }
  // dsh-mnemon style: ### English / ### 简体中文; dsh-mobile style: **zh-Hans** / **en**
  const rows = text.split(/\r?\n/)
  const marks = []
  for (let i = 0; i < rows.length; i++) {
    const mark = /^\s*(?:\*\*|\*)\s*(zh-Hans|zh-Hant|zh-CN|zh|简体中文|中文|en|English|英文)\s*(?:\*\*|\*)\s*:?\s*$/i.exec(rows[i])
      || /^\s*#{1,6}\s*(zh-Hans|zh-Hant|zh-CN|zh|简体中文|中文|en|English|英文)\s*:?\s*$/i.exec(rows[i])
    if (mark) marks.push({ line: i, id: mark[1].toLowerCase() })
  }
  if (marks.length > 0) {
    const prefer = lang === 'zh' ? ['zh-hans', 'zh-cn', 'zh', '简体中文', '中文', 'zh-hant'] : ['en', 'english', '英文']
    let picked = -1
    for (const id of prefer) {
      picked = marks.findIndex(mark => mark.id === id)
      if (picked >= 0) break
    }
    if (picked >= 0) {
      const start = marks[picked].line + 1
      const end = picked + 1 < marks.length ? marks[picked + 1].line : rows.length
      return rows.slice(start, end).join('\n').trim()
    }
  }
  return text.trim()
}

/** Turn a release body into light Markdown for the client renderer; never keeps HTML. */
function releaseBodyToMarkdown(body, lang) {
  let text = pickReleaseLanguage(body, lang)
  text = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, inner) => '\n' + '#'.repeat(Math.min(6, Number(level) + 1)) + ' ' + inner.replace(/<[^>]+>/g, '').trim() + '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(?:p|div|li|ul|ol|tr|table)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
  text = text.split('\n')
    .filter(line => !/^\s*(?:\[[^\]]+\]\(#[^)]+\)\s*\|?\s*)+$/.test(line))
    .join('\n')
  return text.trim()
}

// ---------------------------------------------------------------------------
// Package, profile and registry lookup
// ---------------------------------------------------------------------------

async function lookupBundle(ctx, packageName) {
  try {
    const list = await ctx.pluginManager.listBundles({ names: [packageName] })
    return Array.isArray(list) ? list[0] : undefined
  } catch {
    return undefined
  }
}

/** Directory of the installed package: profile node_modules first, then a link: or local source. */
function packageDirectory(packageName, bundle) {
  const dirs = [join(profileDirectory(), 'node_modules', ...packageName.split('/'))]
  const source = typeof bundle?.source === 'string' ? bundle.source : ''
  if (source.startsWith('link:')) dirs.push(source.slice(5))
  else if (source.startsWith('file:')) dirs.push(source.slice(5))
  else if (source && isAbsolute(source)) dirs.push(source)
  for (const dir of dirs) {
    try {
      if (existsSync(join(dir, 'package.json'))) return dir
    } catch { /* keep looking */ }
  }
  return undefined
}

async function readLocalManifest(dir) {
  if (!dir) return undefined
  try {
    return JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))
  } catch {
    return undefined
  }
}

/** Registry base URLs in the order to try: scoped/npmrc registry, then npm and npmmirror. */
async function registryCandidates(packageName) {
  let npmrc = ''
  try { npmrc = await readFile(join(profileDirectory(), '.npmrc'), 'utf8') } catch { /* no .npmrc */ }
  const list = []
  if (packageName.startsWith('@')) {
    const scope = packageName.slice(0, packageName.indexOf('/'))
    const escaped = scope.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const scoped = new RegExp('^\\s*' + escaped + ':registry\\s*=\\s*(\\S+)\\s*$', 'm').exec(npmrc)
    if (scoped) list.push(scoped[1])
  }
  const general = /^\s*registry\s*=\s*(\S+)\s*$/m.exec(npmrc)
  if (general) list.push(general[1])
  list.push('https://registry.npmjs.org/', 'https://registry.npmmirror.com/')
  return [...new Set(list.map(base => base.endsWith('/') ? base : base + '/'))]
}

async function fetchRegistry(packageName) {
  for (const base of await registryCandidates(packageName)) {
    const url = base + (packageName.startsWith('@') ? '@' + encodeURIComponent(packageName.slice(1)) : encodeURIComponent(packageName))
    const fetched = await fetchJson(url, 7000)
    if (fetched.ok && fetched.data && typeof fetched.data === 'object' && fetched.data.versions) return fetched.data
  }
  return undefined
}

/** `{ owner, repo, slug }` for a GitHub repository value; undefined for other hosts. */
export function parseGitHubRepo(value) {
  const raw = typeof value === 'string' ? value : value && typeof value === 'object' ? value.url : ''
  let text = String(raw || '').trim()
  if (!text) return undefined
  text = text.replace(/^git\+/, '')
  if (/^github:/i.test(text)) text = 'https://github.com/' + text.slice(7)
  let owner
  let rest
  const url = /github\.com[:/]([^/]+)\/([^/#?]+)/i.exec(text)
  if (url) { owner = url[1]; rest = url[2] }
  else if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(text)) { [owner, rest] = text.split('/') }
  if (!owner || !rest) return undefined
  const repo = rest.replace(/\.git$/i, '')
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return undefined
  return { owner, repo, slug: owner + '/' + repo }
}

// ---------------------------------------------------------------------------
// Changelog sources
// ---------------------------------------------------------------------------

function changelogNames(lang) {
  const zh = ['CHANGELOG.zh-CN.md', 'CHANGELOG.zh.md', 'CHANGELOG_CN.md', 'CHANGELOG.zh-Hans.md', 'CHANGELOG.cn.md']
  const en = ['CHANGELOG.en.md', 'CHANGELOG.en-US.md', 'CHANGELOG_EN.md']
  const common = ['CHANGELOG.md', 'changelog.md', 'Changelog.md', 'CHANGELOG', 'HISTORY.md', 'HISTORY', 'CHANGES.md', 'RELEASE_NOTES.md', 'NEWS.md', 'docs/CHANGELOG.md']
  return lang === 'zh' ? [...zh, ...common, ...en] : [...en, ...common, ...zh]
}

// ---------------------------------------------------------------------------
// GitHub mirrors and source health
// ---------------------------------------------------------------------------

const GITHUB_RAW = 'https://raw.githubusercontent.com/'
const GITHUB_API = 'https://api.github.com/'

// Raw and API have separate keys: a mirror can answer one and refuse the other.
const GITHUB_MIRRORS = [
  { key: 'gh-proxy', prefix: 'https://gh-proxy.com/' },
  { key: 'ghproxy.net', prefix: 'https://ghproxy.net/' },
  { key: 'gh.ddlc.top', prefix: 'https://gh.ddlc.top/' },
]

// jsDelivr edge hosts serve the same npm and GitHub content.
const JSDELIVR_ORIGINS = [
  { key: 'jsdelivr', origin: 'https://cdn.jsdelivr.net' },
  { key: 'fastly-jsdelivr', origin: 'https://fastly.jsdelivr.net' },
  { key: 'gcore-jsdelivr', origin: 'https://gcore.jsdelivr.net' },
]

/**
 * Per-source stats from real requests: successes record an EWMA latency (ms)
 * so the fastest sources are preferred next time; failures enter an
 * exponential cooldown (30 s doubling up to 10 min) and are skipped while
 * any healthy source exists.
 */
const sourceHealth = new Map()
const RACE_WIDTH = 4
const ABSENCE_GRACE_MS = 300

function isCooling(key) {
  const state = sourceHealth.get(key)
  return !!state && state.cooldownUntil > Date.now()
}

function settleSource(key, ok, ms) {
  let state = sourceHealth.get(key)
  if (!state) {
    state = { latency: 0, fails: 0, cooldownUntil: 0 }
    sourceHealth.set(key, state)
  }
  if (ok) {
    state.fails = 0
    state.cooldownUntil = 0
    if (typeof ms === 'number' && ms >= 0) {
      state.latency = state.latency > 0 ? Math.round(state.latency * 0.6 + ms * 0.4) : ms
    }
    return
  }
  state.fails += 1
  state.cooldownUntil = Date.now() + Math.min(10 * 60 * 1000, 30 * 1000 * 2 ** Math.min(state.fails, 5))
}

function rankSources(candidates) {
  const now = Date.now()
  return candidates
    .map((candidate, index) => ({ candidate, index, state: sourceHealth.get(candidate.key) }))
    .sort((a, b) => {
      const coolingA = a.state && a.state.cooldownUntil > now ? 1 : 0
      const coolingB = b.state && b.state.cooldownUntil > now ? 1 : 0
      if (coolingA !== coolingB) return coolingA - coolingB
      const latA = a.state && a.state.latency > 0 ? a.state.latency : Infinity
      const latB = b.state && b.state.latency > 0 ? b.state.latency : Infinity
      if (latA !== latB) return latA - latB
      return a.index - b.index
    })
    .map(entry => entry.candidate)
}

function remainingMs(deadline, cap) {
  return Math.max(1200, Math.min(cap, deadline - Date.now()))
}

/** Pick up to `width` candidates, taking one per provider group before filling by rank. */
function pickRaceBatch(candidates, width) {
  const ordered = rankSources(candidates)
  const chosen = []
  const groups = new Set()
  for (const candidate of ordered) {
    if (chosen.length >= width) break
    if (candidate.group && !groups.has(candidate.group)) {
      groups.add(candidate.group)
      chosen.push(candidate)
    }
  }
  for (const candidate of ordered) {
    if (chosen.length >= width) break
    if (!chosen.includes(candidate)) chosen.push(candidate)
  }
  return { chosen, rest: ordered.filter(candidate => !chosen.includes(candidate)) }
}

/**
 * Race one batch. The first success settles the answer; requests still in
 * flight keep running and record their own latency (or failure) when they end.
 * A 404 only ends the race after a short grace for a slower success to arrive.
 */
function raceBatch(batch, attempt, classify, deadline) {
  return new Promise((resolve) => {
    let pending = batch.length
    let settled = false
    let winner = null
    let missingSeen = false
    let graceTimer = null
    const finish = (outcome) => {
      if (settled) return
      settled = true
      if (graceTimer !== null) clearTimeout(graceTimer)
      resolve(outcome)
    }
    for (const candidate of batch) {
      const started = Date.now()
      attempt(candidate, remainingMs(deadline, 6000)).then((fetched) => {
        const ms = Date.now() - started
        const kind = classify(fetched, candidate)
        if (kind === 'found') {
          settleSource(candidate.key, true, ms)
          if (winner === null) {
            winner = { candidate, fetched, ms }
            finish({ winner })
          }
        } else if (kind === 'missing') {
          settleSource(candidate.key, true, ms)
          missingSeen = true
          if (graceTimer === null) {
            graceTimer = setTimeout(() => {
              if (winner === null) finish({ winner: null, missing: true })
              else finish({ winner })
            }, ABSENCE_GRACE_MS)
          }
        } else {
          settleSource(candidate.key, false, ms)
        }
      }).catch(() => {
        settleSource(candidate.key, false, Date.now() - started)
      }).finally(() => {
        pending -= 1
        if (pending === 0 && !settled) finish(winner === null ? { winner: null, missing: missingSeen } : { winner })
      })
    }
  })
}

/**
 * Race healthy sources first, then cooled-down ones only as a last resort.
 * Returns the first successful answer, or null when every source missed or failed.
 */
async function raceSources(candidates, attempt, classify, deadline, width = RACE_WIDTH) {
  const pools = [candidates.filter(candidate => !isCooling(candidate.key)), candidates.filter(candidate => isCooling(candidate.key))]
  for (const pool of pools) {
    let remaining = pool
    while (remaining.length > 0 && Date.now() < deadline) {
      const { chosen } = pickRaceBatch(remaining, width)
      const outcome = await raceBatch(chosen, attempt, classify, deadline)
      if (outcome.winner) return outcome.winner
      if (outcome.missing) return null
      remaining = remaining.filter(candidate => !chosen.includes(candidate))
    }
  }
  return null
}

function classifyFile(fetched) {
  if (fetched.status === 404) return 'missing'
  if (fetched.ok && fetched.text && fetched.text.trim().length > 0) return 'found'
  return 'failed'
}

function classifyReleases(fetched, candidate) {
  if (fetched.ok && Array.isArray(fetched.data)) return 'found'
  if (candidate.group === 'direct' && fetched.status === 404) return 'missing'
  return 'failed'
}

/** The shorter list remote probes try: the language variants worth asking for, then the usual root files. */
function networkChangelogNames(lang) {
  return lang === 'zh'
    ? ['CHANGELOG.zh-CN.md', 'CHANGELOG.md', 'CHANGELOG', 'docs/CHANGELOG.md']
    : ['CHANGELOG.md', 'CHANGELOG', 'HISTORY.md', 'docs/CHANGELOG.md']
}

async function readLocalDoc(dir, lang) {
  if (!dir) return null
  for (const rel of changelogNames(lang)) {
    try {
      const buffer = await readFile(join(dir, ...rel.split('/')))
      if (buffer.byteLength === 0 || buffer.byteLength > MAX_FILE_BYTES) continue
      const entries = parseChangelog(buffer.toString('utf8'))
      if (entries.length > 0) return { entries, source: 'local', url: null }
    } catch { /* absent or unreadable */ }
  }
  return null
}


function npmFileCandidates(packageName, version, rel) {
  return [
    ...JSDELIVR_ORIGINS.map(host => ({
      key: host.key + '-npm',
      group: 'jsdelivr',
      url: host.origin + '/npm/' + packageName + '@' + version + '/' + rel,
    })),
    { key: 'unpkg', group: 'unpkg', url: 'https://unpkg.com/' + packageName + '@' + version + '/' + rel },
    { key: 'npmmirror', group: 'npmmirror', url: 'https://registry.npmmirror.com/' + packageName + '/' + version + '/files/' + rel },
  ]
}

async function fetchNpmDoc(packageName, version, lang) {
  const pageUrl = 'https://www.npmjs.com/package/' + packageName + '/v/' + version
  const deadline = Date.now() + 12000
  for (const rel of networkChangelogNames(lang)) {
    if (Date.now() >= deadline) break
    const winner = await raceSources(
      npmFileCandidates(packageName, version, rel),
      (candidate, timeoutMs) => fetchText(candidate.url, timeoutMs, MAX_FILE_BYTES),
      classifyFile,
      deadline,
    )
    if (!winner) continue
    const entries = parseChangelog(winner.fetched.text)
    if (entries.length > 0) return { entries, source: 'npm', url: pageUrl }
  }
  return null
}

/**
 * Read a changelog committed to the repository. For each file the jsDelivr
 * edge hosts, the GitHub raw mirrors and GitHub's own raw host race in
 * parallel: the first success wins and the rest just record their timing.
 */
async function fetchRepoDoc(repo, lang) {
  if (!repo) return null
  const names = networkChangelogNames(lang)
  const deadline = Date.now() + 14000
  for (const branch of ['main', 'master']) {
    for (const rel of names) {
      if (Date.now() >= deadline) return null
      const blobUrl = 'https://github.com/' + repo.slug + '/blob/' + branch + '/' + rel
      const rawUrl = GITHUB_RAW + repo.slug + '/' + branch + '/' + rel
      const candidates = [
        ...JSDELIVR_ORIGINS.map(host => ({
          key: host.key + '-gh',
          group: 'jsdelivr',
          url: host.origin + '/gh/' + repo.slug + '@' + branch + '/' + rel,
        })),
        ...GITHUB_MIRRORS.map(mirror => ({ key: mirror.key + '-raw', group: 'mirror', url: mirror.prefix + rawUrl })),
        { key: 'github-raw', group: 'direct', url: rawUrl },
      ]
      const winner = await raceSources(
        candidates,
        (candidate, timeoutMs) => fetchText(candidate.url, timeoutMs, MAX_FILE_BYTES),
        classifyFile,
        deadline,
      )
      if (!winner) continue
      const entries = parseChangelog(winner.fetched.text)
      if (entries.length > 0) return { entries, source: 'repo', url: blobUrl }
    }
  }
  return null
}

async function fetchReleases(repo) {
  if (!repo) return []
  const target = GITHUB_API + 'repos/' + repo.slug + '/releases?per_page=100'
  const candidates = [
    ...GITHUB_MIRRORS.map(mirror => ({ key: mirror.key + '-api', group: 'mirror', url: mirror.prefix + target })),
    { key: 'github-api', group: 'direct', url: target },
  ]
  const deadline = Date.now() + 12000
  const winner = await raceSources(
    candidates,
    (candidate, timeoutMs) => fetchJson(candidate.url, timeoutMs, 6 * 1024 * 1024),
    classifyReleases,
    deadline,
  )
  return winner && Array.isArray(winner.fetched.data) ? winner.fetched.data : []
}

function releaseEntries(releases, lang) {
  const entries = []
  const seen = new Set()
  for (const release of releases) {
    if (!release || typeof release !== 'object' || release.draft === true) continue
    const version = versionFromTag(release.tag_name)
    if (!version || seen.has(version)) continue
    const body = releaseBodyToMarkdown(release.body, lang)
    if (!body) continue
    seen.add(version)
    const date = typeof release.published_at === 'string' ? release.published_at.slice(0, 10) : null
    const url = typeof release.html_url === 'string' && /^https:\/\/github\.com\//.test(release.html_url) ? release.html_url : null
    entries.push({ version, date, body, source: 'releases', url })
  }
  return entries
}

// ---------------------------------------------------------------------------
// Assembling the answer
// ---------------------------------------------------------------------------

/**
 * The version the plugin manager's own Versions section would offer first: the
 * newest one that declares a bundle, accepts this DSH version and is neither
 * deprecated nor a prerelease. Its answer is authoritative; the npm registry
 * listing is the fallback when the Host check is refused or takes over 4s.
 */
async function resolveTarget(ctx, packageName, bundle, installed, registry) {
  if (bundle !== undefined && bundle.update !== 'registry') return undefined
  const released = registry ? Object.keys(registry.versions || {}).filter(version => VERSION_RE.test(version)) : []
  const newerStable = released.filter(version => compareVersions(version, installed) > 0 && !version.includes('-'))
  newerStable.sort((a, b) => compareVersions(b, a))
  const fallback = newerStable[0]
  // No newer stable version exists at all: no need to run pnpm's version check.
  if (fallback === undefined) return undefined
  try {
    const list = await withTimeout(
      ctx.pluginManager.listVersions(packageName, undefined, AbortSignal.timeout(3000)),
      3300,
      undefined,
    )
    if (list && list.status === 'listed') {
      const candidate = list.versions.find(version => version && version.bundle && version.incompatible === undefined && version.deprecated === undefined && !version.prerelease)
      return candidate ? candidate.version : undefined
    }
    if (list && list.status === 'refused' && list.problem === 'not-updatable') return undefined
  } catch { /* fall through to the registry listing */ }
  return fallback
}

async function buildNotes(ctx, packageName, installed, lang) {
  const registryPromise = fetchRegistry(packageName)
  const [bundle, registry] = await Promise.all([lookupBundle(ctx, packageName), registryPromise])
  const target = await resolveTarget(ctx, packageName, bundle, installed, registry)
  const dir = packageDirectory(packageName, bundle)
  const manifest = await readLocalManifest(dir)
  const repoValue = manifest?.repository || registry?.repository || manifest?.homepage || registry?.homepage || ''
  const repo = parseGitHubRepo(repoValue)
  const hasUpdate = target !== undefined && compareVersions(target, installed) > 0

  let doc = null
  const localDoc = hasUpdate ? null : await readLocalDoc(dir, lang)
  // Fetch release notes alongside the changelog when they are likely needed, so
  // a repository without a CHANGELOG does not wait for two sequential requests.
  const releasesPromise = repo && (hasUpdate || !localDoc) ? fetchReleases(repo) : Promise.resolve([])
  if (hasUpdate) {
    const [npmDoc, repoDoc] = await Promise.all([
      fetchNpmDoc(packageName, target, lang),
      fetchRepoDoc(repo, lang),
    ])
    doc = npmDoc || repoDoc || await readLocalDoc(dir, lang)
  } else if (localDoc) {
    doc = localDoc
  } else {
    const [npmDoc, repoDoc] = await Promise.all([
      fetchNpmDoc(packageName, installed, lang),
      fetchRepoDoc(repo, lang),
    ])
    doc = npmDoc || repoDoc
  }

  const entries = doc
    ? doc.entries.map(entry => ({ ...entry, source: entry.source || doc.source, url: entry.url || doc.url || null }))
    : []
  const wanted = version => hasUpdate
    ? compareVersions(version, installed) > 0 && compareVersions(version, target) <= 0
    : compareVersions(version, installed) === 0
  if (repo && !entries.some(entry => wanted(entry.version))) {
    const releases = await releasesPromise
    if (releases.length > 0) {
      const known = new Set(entries.map(entry => entry.version))
      for (const entry of releaseEntries(releases, lang)) {
        if (!known.has(entry.version)) { entries.push(entry); known.add(entry.version) }
      }
    }
  }
  entries.sort((a, b) => compareVersions(b.version, a.version))

  let mode = 'none'
  let selected = []
  if (hasUpdate) {
    selected = entries.filter(entry => compareVersions(entry.version, installed) > 0 && compareVersions(entry.version, target) <= 0)
    if (selected.length > 0) mode = 'update'
    else if (entries.length > 0) { selected = [entries[0]]; mode = 'fallback' }
  } else {
    selected = entries.filter(entry => compareVersions(entry.version, installed) === 0)
    if (selected.length > 0) mode = 'current'
    else if (entries.length > 0) { selected = [entries[0]]; mode = 'fallback' }
  }

  const outEntries = []
  let total = 0
  for (const entry of selected) {
    let body = String(entry.body || '').trim()
    if (body.length > MAX_BODY_CHARS) body = body.slice(0, MAX_BODY_CHARS).trimEnd() + '\n\n…'
    if (total + body.length > MAX_TOTAL_CHARS) break
    total += body.length
    outEntries.push({ version: entry.version, date: entry.date || null, body, source: entry.source || 'none', url: entry.url || null })
  }
  const sources = new Set(outEntries.map(entry => entry.source))
  const source = outEntries.length === 0 ? 'none' : sources.size > 1 ? 'mixed' : [...sources][0]
  const homepage = typeof manifest?.homepage === 'string' ? manifest.homepage : typeof registry?.homepage === 'string' ? registry.homepage : null

  return {
    ok: true,
    name: packageName,
    installed,
    target: hasUpdate ? target : null,
    hasUpdate,
    mode,
    source,
    entries: outEntries,
    repository: repo ? 'https://github.com/' + repo.slug : homepage,
    changelogUrl: doc?.url || (repo ? 'https://github.com/' + repo.slug : homepage),
    releasesUrl: repo ? 'https://github.com/' + repo.slug + '/releases' : null,
    npmUrl: registry ? 'https://www.npmjs.com/package/' + packageName : null,
    fetchedAt: Date.now(),
  }
}

async function handleNotes(ctx, request) {
  const url = new URL(request.url)
  const packageName = String(url.searchParams.get('name') || '').trim()
  const installed = String(url.searchParams.get('version') || '').trim().replace(/^v/i, '')
  const lang = /^zh/i.test(String(url.searchParams.get('lang') || '')) ? 'zh' : 'en'
  const refresh = url.searchParams.get('refresh') === '1'
  if (!PACKAGE_RE.test(packageName) || packageName.length > 214) {
    return json({ ok: false, error: 'invalid package name' }, 400)
  }
  if (!VERSION_RE.test(installed)) return json({ ok: false, error: 'invalid version' }, 400)

  const key = packageName + '@' + installed + '|' + lang
  const now = Date.now()
  if (!refresh) {
    const cached = cache.get(key)
    if (cached && cached.expires > now) return json(cached.data)
  }
  let pending = inflight.get(key)
  if (!pending) {
    pending = buildNotes(ctx, packageName, installed, lang)
      .then((data) => {
        if (cache.size >= CACHE_LIMIT) {
          for (const [oldKey, entry] of cache) {
            if (entry.expires <= Date.now()) cache.delete(oldKey)
          }
          if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value)
        }
        cache.set(key, { data, expires: Date.now() + CACHE_TTL })
        return data
      })
      .finally(() => { inflight.delete(key) })
    inflight.set(key, pending)
  }
  try {
    return json(await pending)
  } catch (error) {
    return json({ ok: false, error: 'internal', message: messageOf(error) }, 500)
  }
}

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: NOTES_PATH,
    auth: 'required',
    resource: request => handleNotes(ctx, request),
  }), 'dsh-plugin-changelog: notes route')
}