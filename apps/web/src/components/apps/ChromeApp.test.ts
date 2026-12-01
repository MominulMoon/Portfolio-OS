import { describe, expect, it } from 'vitest'
import { blockedSiteName, toUrl } from './ChromeApp'

describe('toUrl', () => {
  it('keeps explicit http(s) URLs', () => {
    expect(toUrl('https://react.dev')).toBe('https://react.dev')
    expect(toUrl('http://example.com/a?b=1')).toBe('http://example.com/a?b=1')
  })

  it('adds https:// to bare hostnames', () => {
    expect(toUrl('react.dev')).toBe('https://react.dev')
    expect(toUrl('en.wikipedia.org/wiki/Linux')).toBe('https://en.wikipedia.org/wiki/Linux')
  })

  it('turns free text into an embeddable Google search', () => {
    expect(toUrl('ubuntu desktop portfolio')).toBe(
      'https://www.google.com/search?igu=1&q=ubuntu%20desktop%20portfolio',
    )
  })

  it('falls back to the Google home page for empty input', () => {
    expect(toUrl('   ')).toBe('https://www.google.com/webhp?igu=1')
  })
})

describe('blockedSiteName', () => {
  it('recognises known blockers including subdomains and www', () => {
    expect(blockedSiteName('https://github.com/MominulMoon')).toBe('GitHub')
    expect(blockedSiteName('https://www.bing.com/search?q=x')).toBe('Bing')
    expect(blockedSiteName('https://gist.github.com/x')).toBe('GitHub Gist')
  })

  it('does not block embeddable or unknown sites', () => {
    expect(blockedSiteName('https://react.dev')).toBeNull()
    expect(blockedSiteName('https://en.wikipedia.org/wiki/Main_Page')).toBeNull()
    expect(blockedSiteName('https://example.com')).toBeNull()
    expect(blockedSiteName('not a url')).toBeNull()
  })
})
