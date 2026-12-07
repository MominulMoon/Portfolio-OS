export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'type'
  | 'heading'
  | 'property'

export interface CodeToken {
  kind: TokenKind
  text: string
}

const LANGUAGE_LABELS: Record<string, string> = {
  ts: 'TypeScript',
  tsx: 'TypeScript React',
  js: 'JavaScript',
  jsx: 'JavaScript React',
  mjs: 'JavaScript',
  cjs: 'JavaScript',
  json: 'JSON',
  md: 'Markdown',
  css: 'CSS',
  html: 'HTML',
  svg: 'SVG',
  py: 'Python',
  cpp: 'C++',
  cc: 'C++',
  c: 'C',
  h: 'C/C++ Header',
  sql: 'SQL',
  sh: 'Shell',
  bash: 'Shell',
  yml: 'YAML',
  yaml: 'YAML',
  txt: 'Plain Text',
}

const KEYWORDS = new Set([
  'import',
  'export',
  'from',
  'default',
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'while',
  'switch',
  'case',
  'break',
  'continue',
  'async',
  'await',
  'try',
  'catch',
  'finally',
  'throw',
  'new',
  'class',
  'extends',
  'implements',
  'interface',
  'type',
  'enum',
  'true',
  'false',
  'null',
  'undefined',
  'void',
  'typeof',
  'as',
  'in',
  'of',
  'def',
  'elif',
  'pass',
  'lambda',
  'with',
  'yield',
  'struct',
  'include',
  'using',
  'namespace',
  'int',
  'long',
  'double',
  'bool',
  'char',
  'auto',
  'public',
  'private',
  'static',
  'SELECT',
  'FROM',
  'WHERE',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'INDEX',
  'PRIMARY',
  'KEY',
  'NOT',
  'NULL',
  'DEFAULT',
  'ON',
  'CONFLICT',
])

export function detectLanguage(filename: string): string {
  const dot = filename.lastIndexOf('.')
  if (dot <= 0) return 'Plain Text'
  const ext = filename.slice(dot + 1).toLowerCase()
  return LANGUAGE_LABELS[ext] ?? ext.toUpperCase()
}

export function getTokenClassName(kind: TokenKind): string {
  switch (kind) {
    case 'keyword':
      return 'text-[#c586c0]'
    case 'string':
      return 'text-[#ce9178]'
    case 'comment':
      return 'text-[#6a9955] italic'
    case 'number':
      return 'text-[#b5cea8]'
    case 'type':
      return 'text-[#4ec9b0]'
    case 'heading':
      return 'font-semibold text-[#569cd6]'
    case 'property':
      return 'text-[#9cdcfe]'
    default:
      return 'text-[#d4d4d4]'
  }
}

/**
 * Lightweight line-by-line syntax tokenizer for the built-in VS Code viewer.
 * Always returns tokens whose concatenated text equals the exact input line.
 */
export function tokenizeLine(line: string, language: string): CodeToken[] {
  if (!line) return []

  if (language === 'Markdown') {
    if (/^\s*#{1,6}\s/.test(line)) {
      return [{ kind: 'heading', text: line }]
    }
    if (/^\s*```/.test(line)) {
      return [{ kind: 'comment', text: line }]
    }
    return [{ kind: 'plain', text: line }]
  }

  if (language === 'Plain Text') {
    return [{ kind: 'plain', text: line }]
  }

  const tokens: CodeToken[] = []
  let i = 0
  const len = line.length

  const push = (kind: TokenKind, text: string) => {
    const prev = tokens[tokens.length - 1]
    if (prev && prev.kind === kind) {
      prev.text += text
    } else {
      tokens.push({ kind, text })
    }
  }

  while (i < len) {
    const ch = line[i]
    const next = line[i + 1]

    // Line comments: //, --, or # (for Python/Shell/YAML/C preprocessor)
    if (
      (ch === '/' && next === '/') ||
      (ch === '-' && next === '-' && language === 'SQL') ||
      (ch === '#' && (language === 'Python' || language === 'Shell' || language === 'YAML'))
    ) {
      push('comment', line.slice(i))
      break
    }

    // Strings: '...', "...", `...`
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch
      let end = i + 1
      while (end < len) {
        if (line[end] === '\\') {
          end += 2
          continue
        }
        if (line[end] === quote) {
          end += 1
          break
        }
        end += 1
      }
      const raw = line.slice(i, end)
      // In JSON, quoted keys followed by ':' use property color.
      const restTrimmed = line.slice(end).trimStart()
      const kind: TokenKind =
        language === 'JSON' && restTrimmed.startsWith(':') ? 'property' : 'string'
      push(kind, raw)
      i = end
      continue
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_$]/.test(line[i - 1]))) {
      let end = i + 1
      while (end < len && /[0-9._xXa-fA-F]/.test(line[end])) end += 1
      push('number', line.slice(i, end))
      i = end
      continue
    }

    // Identifiers / keywords / PascalCase types
    if (/[a-zA-Z_$]/.test(ch)) {
      let end = i + 1
      while (end < len && /[a-zA-Z0-9_$]/.test(line[end])) end += 1
      const word = line.slice(i, end)
      if (KEYWORDS.has(word)) {
        push('keyword', word)
      } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word) && word.length > 1) {
        push('type', word)
      } else {
        push('plain', word)
      }
      i = end
      continue
    }

    push('plain', ch)
    i += 1
  }

  return tokens
}
