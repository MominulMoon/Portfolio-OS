import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { desc } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { profileInfo } from '../db/schema.js'
import { getHandles } from '../lib/handles.js'
import { rateLimit } from '../lib/rate-limit.js'

export interface GithubRepoItem {
  name: string
  description: string
  language: string | null
  stars: number
  defaultBranch: string
  htmlUrl: string
  updatedAt: string
}

export interface GithubTreeEntry {
  path: string
  type: 'blob' | 'tree'
  size?: number
}

const CACHE_TTL_MS = 10 * 60 * 1000
const FETCH_TIMEOUT_MS = 8000
const MAX_FILE_BYTES = 200 * 1024
const MAX_TREE_ENTRIES = 300

const cache = new Map<string, { data: unknown; expiresAt: number }>()

const SAFE_REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/
const SAFE_BRANCH_RE = /^[a-zA-Z0-9._/-]{1,100}$/

const treeQuerySchema = z.object({
  repo: z.string().regex(SAFE_REPO_RE, 'Invalid repository name'),
  branch: z
    .string()
    .regex(SAFE_BRANCH_RE, 'Invalid branch name')
    .refine((v) => !v.includes('..') && !v.startsWith('/'), 'Invalid branch name')
    .optional(),
})

const fileQuerySchema = z.object({
  repo: z.string().regex(SAFE_REPO_RE, 'Invalid repository name'),
  path: z
    .string()
    .min(1)
    .max(400)
    .refine(
      (v) => !v.includes('..') && !v.startsWith('/') && !v.includes('\\'),
      'Invalid file path',
    ),
  branch: z
    .string()
    .regex(SAFE_BRANCH_RE, 'Invalid branch name')
    .refine((v) => !v.includes('..') && !v.startsWith('/'), 'Invalid branch name')
    .optional(),
})

function getCached<T>(key: string): T | null {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() >= entry.expiresAt) {
    cache.delete(key)
    return null
  }
  return entry.data as T
}

function setCached(key: string, data: unknown): void {
  if (cache.size > 200) {
    const firstKey = cache.keys().next().value
    if (firstKey) cache.delete(firstKey)
  }
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS })
}

function githubHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN
  return {
    'User-Agent': 'ubuntu-desktop-portfolio',
    Accept: 'application/vnd.github+json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function resolveGithubHandle(): Promise<string> {
  try {
    const [row] = await db
      .select({ codeforcesUrl: profileInfo.codeforcesUrl, githubUrl: profileInfo.githubUrl })
      .from(profileInfo)
      .orderBy(desc(profileInfo.updatedAt))
      .limit(1)
    return getHandles(row).github
  } catch {
    return getHandles().github
  }
}

async function fetchGithubJson<T>(
  url: string,
): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  try {
    const res = await fetch(url, {
      headers: githubHeaders(),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!res.ok) return { ok: false, status: res.status }
    return { ok: true, data: (await res.json()) as T }
  } catch {
    return { ok: false, status: 502 }
  }
}

export const githubRoute = new Hono()
  .use('*', rateLimit({ windowMs: 60_000, max: 60 }))
  .get('/repos', async (c) => {
    const handle = await resolveGithubHandle()
    if (!handle) {
      return c.json({ error: 'GitHub handle is not configured.' }, 500)
    }

    const cacheKey = `repos:${handle}`
    const hit = getCached<{ handle: string; repos: GithubRepoItem[] }>(cacheKey)
    if (hit) return c.json(hit)

    const result = await fetchGithubJson<
      Array<{
        name: string
        description: string | null
        language: string | null
        stargazers_count: number
        default_branch: string
        html_url: string
        updated_at: string
        fork: boolean
      }>
    >(`https://api.github.com/users/${encodeURIComponent(handle)}/repos?per_page=30&sort=updated`)

    if (!result.ok) {
      return c.json({ error: 'Could not load repositories from GitHub right now.' }, 502)
    }

    const repos: GithubRepoItem[] = result.data
      .filter((r) => !r.fork)
      .sort(
        (a, b) =>
          b.stargazers_count - a.stargazers_count || b.updated_at.localeCompare(a.updated_at),
      )
      .slice(0, 15)
      .map((r) => ({
        name: r.name,
        description: r.description ?? '',
        language: r.language,
        stars: r.stargazers_count ?? 0,
        defaultBranch: r.default_branch || 'main',
        htmlUrl: r.html_url,
        updatedAt: r.updated_at,
      }))

    const payload = { handle, repos }
    setCached(cacheKey, payload)
    return c.json(payload)
  })
  .get('/tree', zValidator('query', treeQuerySchema), async (c) => {
    const handle = await resolveGithubHandle()
    if (!handle) {
      return c.json({ error: 'GitHub handle is not configured.' }, 500)
    }

    const { repo, branch = 'main' } = c.req.valid('query')
    const cacheKey = `tree:${handle}/${repo}@${branch}`
    const hit = getCached<{
      handle: string
      repo: string
      branch: string
      truncated: boolean
      entries: GithubTreeEntry[]
    }>(cacheKey)
    if (hit) return c.json(hit)

    const url = `https://api.github.com/repos/${encodeURIComponent(handle)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`
    const result = await fetchGithubJson<{
      truncated?: boolean
      tree?: Array<{ path?: string; type?: string; size?: number }>
    }>(url)

    if (!result.ok) {
      return c.json(
        { error: 'Could not load repository tree from GitHub.' },
        result.status === 404 ? 404 : 502,
      )
    }

    const rawTree = Array.isArray(result.data.tree) ? result.data.tree : []
    const entries: GithubTreeEntry[] = []
    for (const item of rawTree) {
      if (!item.path || (item.type !== 'blob' && item.type !== 'tree')) continue
      if (entries.length >= MAX_TREE_ENTRIES) break
      entries.push({
        path: item.path,
        type: item.type,
        ...(typeof item.size === 'number' ? { size: item.size } : {}),
      })
    }

    const payload = {
      handle,
      repo,
      branch,
      truncated: Boolean(result.data.truncated) || rawTree.length > MAX_TREE_ENTRIES,
      entries,
    }
    setCached(cacheKey, payload)
    return c.json(payload)
  })
  .get('/file', zValidator('query', fileQuerySchema), async (c) => {
    const handle = await resolveGithubHandle()
    if (!handle) {
      return c.json({ error: 'GitHub handle is not configured.' }, 500)
    }

    const { repo, path, branch = 'main' } = c.req.valid('query')
    const cacheKey = `file:${handle}/${repo}@${branch}:${path}`
    const hit = getCached<{
      path: string
      content: string
      size: number
      htmlUrl: string
      binary: boolean
    }>(cacheKey)
    if (hit) return c.json(hit)

    const encodedPath = path
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/')
    const url = `https://api.github.com/repos/${encodeURIComponent(handle)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`

    const result = await fetchGithubJson<{
      type?: string
      size?: number
      encoding?: string
      content?: string
      html_url?: string
    }>(url)

    if (!result.ok) {
      return c.json(
        { error: 'Could not load file from GitHub.' },
        result.status === 404 ? 404 : 502,
      )
    }

    if (result.data.type !== 'file') {
      return c.json({ error: 'Requested path is not a file.' }, 400)
    }

    const size = result.data.size ?? 0
    if (size > MAX_FILE_BYTES) {
      return c.json({ error: 'File is too large to preview (> 200 KB).' }, 413)
    }

    const rawBase64 = (result.data.content ?? '').replace(/\n/g, '')
    const buffer =
      result.data.encoding === 'base64' ? Buffer.from(rawBase64, 'base64') : Buffer.from(rawBase64)
    const isBinary = buffer.subarray(0, 1024).includes(0)

    const payload = {
      path,
      content: isBinary ? '' : buffer.toString('utf8'),
      size,
      htmlUrl:
        result.data.html_url ?? `https://github.com/${handle}/${repo}/blob/${branch}/${path}`,
      binary: isBinary,
    }
    setCached(cacheKey, payload)
    return c.json(payload)
  })
