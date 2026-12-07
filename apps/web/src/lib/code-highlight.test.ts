import { describe, expect, it } from 'vitest'
import { detectLanguage, tokenizeLine } from './code-highlight'

describe('code-highlight', () => {
  it('detects common language extensions', () => {
    expect(detectLanguage('App.tsx')).toBe('TypeScript React')
    expect(detectLanguage('index.ts')).toBe('TypeScript')
    expect(detectLanguage('README.md')).toBe('Markdown')
    expect(detectLanguage('package.json')).toBe('JSON')
    expect(detectLanguage('Makefile')).toBe('Plain Text')
  })

  it('preserves exact line text across all tokens', () => {
    const samples = [
      'export async function greet(name: string) { return `hi ${name}` // hello }',
      '  "name": "ubuntu-desktop-portfolio",',
      '# Heading Level 1',
      'SELECT count FROM chat_usage WHERE id = 42 -- comment',
    ]
    const langs = ['TypeScript', 'JSON', 'Markdown', 'SQL']

    samples.forEach((line, idx) => {
      const tokens = tokenizeLine(line, langs[idx])
      expect(tokens.map((t) => t.text).join('')).toBe(line)
    })
  })

  it('classifies TypeScript keywords, types, strings, numbers, and comments', () => {
    const tokens = tokenizeLine('const total: UserCount = 42 // answer', 'TypeScript')
    expect(tokens.some((t) => t.kind === 'keyword' && t.text === 'const')).toBe(true)
    expect(tokens.some((t) => t.kind === 'type' && t.text === 'UserCount')).toBe(true)
    expect(tokens.some((t) => t.kind === 'number' && t.text === '42')).toBe(true)
    expect(tokens.some((t) => t.kind === 'comment' && t.text === '// answer')).toBe(true)
  })

  it('distinguishes JSON property keys from string values', () => {
    const tokens = tokenizeLine('  "title": "Desktop Portfolio"', 'JSON')
    expect(tokens.some((t) => t.kind === 'property' && t.text === '"title"')).toBe(true)
    expect(tokens.some((t) => t.kind === 'string' && t.text === '"Desktop Portfolio"')).toBe(true)
  })
})
