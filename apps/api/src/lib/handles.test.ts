import { afterEach, describe, expect, it } from 'vitest'
import { getHandles, parseCodeforcesHandle, parseGithubHandle } from './handles.js'

const saved = { ...process.env }

afterEach(() => {
  process.env = { ...saved }
})

describe('handle parsers', () => {
  it('extracts the Codeforces handle', () => {
    expect(parseCodeforcesHandle('https://codeforces.com/profile/Mominul_Moon')).toBe(
      'Mominul_Moon',
    )
    expect(parseCodeforcesHandle('codeforces.com/profile/some.one-1')).toBe('some.one-1')
    expect(parseCodeforcesHandle('https://example.com')).toBeNull()
    expect(parseCodeforcesHandle(undefined)).toBeNull()
  })

  it('extracts the GitHub handle but not reserved paths', () => {
    expect(parseGithubHandle('https://github.com/MominulMoon/Portfolio')).toBe('MominulMoon')
    expect(parseGithubHandle('https://github.com/MominulMoon')).toBe('MominulMoon')
    expect(parseGithubHandle('https://github.com/orgs/vercel')).toBeNull()
    expect(parseGithubHandle('https://gitlab.com/foo')).toBeNull()
  })
})

describe('getHandles', () => {
  it('falls back to the bundled profile URLs', () => {
    delete process.env.CODEFORCES_HANDLE
    delete process.env.GITHUB_HANDLE
    expect(getHandles()).toEqual({ codeforces: 'Mominul_Moon', github: 'MominulMoon' })
  })

  it('prefers explicit env overrides', () => {
    process.env.CODEFORCES_HANDLE = 'override_cf'
    process.env.GITHUB_HANDLE = 'override_gh'
    expect(getHandles()).toEqual({ codeforces: 'override_cf', github: 'override_gh' })
  })

  it('uses profile URLs passed in (e.g. from the database) before the bundled profile', () => {
    delete process.env.CODEFORCES_HANDLE
    delete process.env.GITHUB_HANDLE
    expect(
      getHandles({
        codeforcesUrl: 'https://codeforces.com/profile/Other',
        githubUrl: 'https://github.com/OtherUser',
      }),
    ).toEqual({ codeforces: 'Other', github: 'OtherUser' })
  })
})
