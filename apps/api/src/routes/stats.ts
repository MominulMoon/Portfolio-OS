import { Hono } from 'hono'
import { desc } from 'drizzle-orm'
import { db } from '../db/index.js'
import { profileInfo } from '../db/schema.js'
import { getHandles, type Handles } from '../lib/handles.js'
import { rateLimit } from '../lib/rate-limit.js'

interface CodeforcesStats {
  handle: string
  rating: number
  maxRating: number
  rank: string
  maxRank: string
  contribution: number
  solvedCount: number
  contests: number
  history: Array<{ contestName: string; newRating: number }>
}

interface GithubStats {
  handle: string
  publicRepos: number
  followers: number
  following: number
  stars: number
}

export interface StatsPayload {
  codeforces: CodeforcesStats | null
  github: GithubStats | null
  fetchedAt: string
}

const CACHE_TTL_MS = 10 * 60 * 1000
const FETCH_TIMEOUT_MS = 8000

let cachedStats: { key: string; data: StatsPayload; expiresAt: number } | null = null

async function fetchJson<T>(url: string, init: RequestInit = {}): Promise<T | null> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function fetchCodeforces(handle: string): Promise<CodeforcesStats | null> {
  const [info, rating, status] = await Promise.all([
    fetchJson<{
      status: string
      result?: Array<{
        rating?: number
        maxRating?: number
        rank?: string
        maxRank?: string
        contribution?: number
      }>
    }>(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`),
    fetchJson<{ status: string; result?: Array<{ contestName: string; newRating: number }> }>(
      `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`,
    ),
    fetchJson<{
      status: string
      result?: Array<{ verdict?: string; problem?: { contestId?: number; index?: string } }>
    }>(`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&count=5000`),
  ])

  const user = info?.status === 'OK' ? info.result?.[0] : undefined
  if (!user) return null

  const solvedSet = new Set<string>()
  if (status?.status === 'OK' && Array.isArray(status.result)) {
    for (const sub of status.result) {
      if (sub.verdict === 'OK' && sub.problem) {
        solvedSet.add(`${sub.problem.contestId ?? ''}-${sub.problem.index ?? ''}`)
      }
    }
  }

  const history = rating?.status === 'OK' && Array.isArray(rating.result) ? rating.result : []

  return {
    handle,
    rating: user.rating ?? 0,
    maxRating: user.maxRating ?? 0,
    rank: user.rank ?? 'unrated',
    maxRank: user.maxRank ?? 'unrated',
    contribution: user.contribution ?? 0,
    solvedCount: solvedSet.size,
    contests: history.length,
    history: history.map((h) => ({ contestName: h.contestName, newRating: h.newRating })),
  }
}

async function fetchGithub(handle: string): Promise<GithubStats | null> {
  // An optional token lifts the 60 req/h anonymous limit (shared across all visitors of a serverless IP).
  const token = process.env.GITHUB_TOKEN
  const headers: Record<string, string> = {
    'User-Agent': 'ubuntu-desktop-portfolio',
    Accept: 'application/vnd.github+json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  const [user, repos] = await Promise.all([
    fetchJson<{ public_repos?: number; followers?: number; following?: number }>(
      `https://api.github.com/users/${encodeURIComponent(handle)}`,
      { headers },
    ),
    fetchJson<Array<{ stargazers_count?: number }>>(
      `https://api.github.com/users/${encodeURIComponent(handle)}/repos?per_page=100`,
      { headers },
    ),
  ])
  if (!user) return null

  const repoList = Array.isArray(repos) ? repos : []
  const stars = repoList.reduce((sum, repo) => sum + (repo.stargazers_count ?? 0), 0)

  return {
    handle,
    publicRepos: user.public_repos ?? repoList.length,
    followers: user.followers ?? 0,
    following: user.following ?? 0,
    stars,
  }
}

/** Handles come from env overrides or the (DB-backed) profile — never hard-coded. */
async function resolveHandles(): Promise<Handles> {
  try {
    const [row] = await db
      .select({ codeforcesUrl: profileInfo.codeforcesUrl, githubUrl: profileInfo.githubUrl })
      .from(profileInfo)
      .orderBy(desc(profileInfo.updatedAt))
      .limit(1)
    return getHandles(row)
  } catch {
    return getHandles()
  }
}

export const statsRoute = new Hono().get(
  '/',
  rateLimit({ windowMs: 60_000, max: 60 }),
  async (c) => {
    const handles = await resolveHandles()
    const cacheKey = `${handles.codeforces}|${handles.github}`
    if (cachedStats && cachedStats.key === cacheKey && Date.now() < cachedStats.expiresAt) {
      return c.json(cachedStats.data)
    }

    const [codeforces, github] = await Promise.all([
      handles.codeforces ? fetchCodeforces(handles.codeforces) : Promise.resolve(null),
      handles.github ? fetchGithub(handles.github) : Promise.resolve(null),
    ])
    const data: StatsPayload = { codeforces, github, fetchedAt: new Date().toISOString() }

    cachedStats = { key: cacheKey, data, expiresAt: Date.now() + CACHE_TTL_MS }
    return c.json(data)
  },
)
