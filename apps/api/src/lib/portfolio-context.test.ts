import { describe, expect, it } from 'vitest'
import { PROFILE } from './profile.js'
import { formatPortfolioContext, htmlToExcerpt } from './portfolio-context.js'

describe('htmlToExcerpt', () => {
  it('strips tags, decodes entities and collapses whitespace', () => {
    expect(htmlToExcerpt('<h1>Hi</h1><p>There&nbsp;&amp;&nbsp;<strong>back</strong></p>')).toBe(
      'Hi There & back',
    )
  })

  it('truncates long content with an ellipsis', () => {
    const long = `<p>${'word '.repeat(200)}</p>`
    const excerpt = htmlToExcerpt(long, 50)
    expect(excerpt.length).toBeLessThanOrEqual(51)
    expect(excerpt.endsWith('…')).toBe(true)
  })
})

describe('formatPortfolioContext', () => {
  const context = formatPortfolioContext({
    profile: PROFILE,
    projects: PROFILE.projects,
    notes: [{ title: 'Devlog', excerpt: 'How I built the terminal.' }],
  })

  it('is built from the same profile the web app renders', () => {
    expect(context).toContain(PROFILE.fullName)
    expect(context).toContain(`Codeforces: ${PROFILE.codeforcesUrl}`)
    expect(context).toContain(`- ${PROFILE.stats[0].label}: ${PROFILE.stats[0].value}`)
  })

  it('includes projects, education, skills and published notes', () => {
    expect(context).toContain('Hand Pose Detector')
    expect(context).toContain('Rajshahi University of Engineering & Technology (RUET)')
    expect(context).toContain('React (90%)')
    expect(context).toContain('How I built the terminal.')
  })

  it('does not contain facts that are not in the profile', () => {
    expect(context).not.toContain('Adobe XD')
    expect(context).not.toContain('MySQL (30%)')
  })

  it('overlays edited profile values', () => {
    const edited = formatPortfolioContext({
      profile: { ...PROFILE, fullName: 'Someone Else', role: 'Intern' },
      projects: [],
      notes: [],
    })
    expect(edited).toContain('Someone Else')
    expect(edited).toContain('Role: Intern')
    expect(edited).not.toContain(PROFILE.projects[0].title)
  })
})
