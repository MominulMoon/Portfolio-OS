import { Hono } from 'hono'

const CF_HANDLE = 'Mominul_Moon'
const GH_HANDLE = 'MominulMoon'

interface StatsPayload {
  codeforces: {
    handle: string
    rating: number
    maxRating: number
    rank: string
    maxRank: string
    contribution: number
    solvedCount: number
    contests: number
    history: Array<{ contestName: string; newRating: number }>
  } | null
  github: {
    handle: string
    publicRepos: number
    followers: number
    following: number
    stars: number
  } | null
  fetchedAt: string
}

let cachedStats: { data: StatsPayload; expiresAt: number } | null = null

async function fetchCodeforces() {
  try {
    const [infoRes, ratingRes, statusRes] = await Promise.all([
      fetch(`https://codeforces.com/api/user.info?handles=${CF_HANDLE}`, {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`https://codeforces.com/api/user.rating?handle=${CF_HANDLE}`, {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`https://codeforces.com/api/user.status?handle=${CF_HANDLE}`, {
        signal: AbortSignal.timeout(8000),
      }),
    ])

    const info = (await infoRes.json()) as {
      status: string
      result?: Array<{
        rating?: number
        maxRating?: number
        rank?: string
        maxRank?: string
        contribution?: number
      }>
    }
    if (info.status !== 'OK' || !info.result?.[0]) return null

    const rating = (await ratingRes.json()) as {
      status: string
      result?: Array<{ contestName: string; newRating: number }>
    }
    const status = (await statusRes.json()) as {
      status: string
      result?: Array<{ verdict?: string; problem?: { contestId?: number; index?: string } }>
    }

    const solvedSet = new Set<string>()
    if (status.status === 'OK' && status.result) {
      for (const sub of status.result) {
        if (sub.verdict === 'OK' && sub.problem) {
          solvedSet.add(`${sub.problem.contestId ?? ''}-${sub.problem.index ?? ''}`)
        }
      }
    }

    const user = info.result[0]
    const history = rating.status === 'OK' && rating.result ? rating.result : []

    return {
      handle: CF_HANDLE,
      rating: user.rating ?? 0,
      maxRating: user.maxRating ?? 0,
      rank: user.rank ?? 'unrated',
      maxRank: user.maxRank ?? 'unrated',
      contribution: user.contribution ?? 0,
      solvedCount: solvedSet.size,
      contests: history.length,
      history: history.map((h) => ({ contestName: h.contestName, newRating: h.newRating })),
    }
  } catch {
    return null
  }
}

async function fetchGithub() {
  try {
    const headers = { 'User-Agent': 'ubuntu-desktop-portfolio' }
    const [userRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${GH_HANDLE}`, {
        headers,
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`https://api.github.com/users/${GH_HANDLE}/repos?per_page=100`, {
        headers,
        signal: AbortSignal.timeout(8000),
      }),
    ])

    if (!userRes.ok) return null
    const user = (await userRes.json()) as {
      public_repos?: number
      followers?: number
      following?: number
    }
    const repos = reposRes.ok
      ? ((await reposRes.json()) as Array<{ stargazers_count?: number }>)
      : []

    const stars = Array.isArray(repos)
      ? repos.reduce((sum, repo) => sum + (repo.stargazers_count ?? 0), 0)
      : 0

    return {
      handle: GH_HANDLE,
      publicRepos: Array.isArray(repos) ? repos.length : (user.public_repos ?? 0),
      followers: user.followers ?? 0,
      following: user.following ?? 0,
      stars,
    }
  } catch {
    return null
  }
}

export const statsRoute = new Hono().get('/', async (c) => {
  if (cachedStats && Date.now() < cachedStats.expiresAt) {
    return c.json(cachedStats.data)
  }

  const [codeforces, github] = await Promise.all([fetchCodeforces(), fetchGithub()])
  const data: StatsPayload = {
    codeforces,
    github,
    fetchedAt: new Date().toISOString(),
  }

  cachedStats = { data, expiresAt: Date.now() + 10 * 60 * 1000 }
  return c.json(data)
})
