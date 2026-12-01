import { PROFILE } from './profile.js'

export interface Handles {
  codeforces: string
  github: string
}

/** `https://codeforces.com/profile/Mominul_Moon` → `Mominul_Moon` */
export function parseCodeforcesHandle(url: string | undefined | null): string | null {
  if (!url) return null
  const match = url.trim().match(/codeforces\.com\/profile\/([A-Za-z0-9_.-]+)/i)
  return match ? match[1] : null
}

/** `https://github.com/MominulMoon/SomeRepo` → `MominulMoon` */
export function parseGithubHandle(url: string | undefined | null): string | null {
  if (!url) return null
  const match = url.trim().match(/github\.com\/([A-Za-z0-9-]+)(?:\/|$)/i)
  return match && !['orgs', 'users', 'search', 'marketplace'].includes(match[1].toLowerCase())
    ? match[1]
    : null
}

/**
 * Resolve the public handles used by the Stats endpoint. Precedence:
 * explicit env override → the (DB-backed) profile URLs → the bundled PROFILE.
 */
export function getHandles(profileUrls?: { codeforcesUrl?: string; githubUrl?: string }): Handles {
  const env = process.env
  return {
    codeforces:
      env.CODEFORCES_HANDLE?.trim() ||
      parseCodeforcesHandle(profileUrls?.codeforcesUrl) ||
      parseCodeforcesHandle(PROFILE.codeforcesUrl) ||
      '',
    github:
      env.GITHUB_HANDLE?.trim() ||
      parseGithubHandle(profileUrls?.githubUrl) ||
      parseGithubHandle(PROFILE.githubUrl) ||
      '',
  }
}
