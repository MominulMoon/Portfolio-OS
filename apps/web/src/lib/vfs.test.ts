import { describe, expect, it } from 'vitest'
import {
  autocompleteInput,
  createEmptyFile,
  createInitialShell,
  formatPath,
  formatPromptPath,
  getNode,
  makeDirectory,
  permanentlyDelete,
  resolvePath,
  restoreFromTrash,
  runVfsCommand,
  trashNode,
  writeTextFile,
} from './vfs'

function fresh() {
  return createInitialShell()
}

function run(state: ReturnType<typeof fresh>, command: string): string {
  return runVfsCommand(state, command) ?? `(not a filesystem command: ${command})`
}

describe('path helpers', () => {
  it('resolves ~, relative, absolute and parent segments', () => {
    expect(resolvePath(['home', 'moon'], '~')).toEqual(['home', 'moon'])
    expect(resolvePath(['home', 'moon'], '~/Projects')).toEqual(['home', 'moon', 'Projects'])
    expect(resolvePath(['home', 'moon', 'Projects'], '..')).toEqual(['home', 'moon'])
    expect(resolvePath(['home', 'moon'], '/home/moon/Desktop')).toEqual(['home', 'moon', 'Desktop'])
    expect(resolvePath(['home', 'moon'], './Documents/../Pictures')).toEqual([
      'home',
      'moon',
      'Pictures',
    ])
  })

  it('formats prompt paths with the home abbreviation', () => {
    expect(formatPromptPath(['home', 'moon'])).toBe('~')
    expect(formatPromptPath(['home', 'moon', 'Projects'])).toBe('~/Projects')
    expect(formatPromptPath(['home'])).toBe('/home')
    expect(formatPath(['home', 'moon'])).toBe('/home/moon')
  })
})

describe('initial filesystem', () => {
  it('contains the home folders shared by Terminal, Files and Trash', () => {
    const state = fresh()
    const home = getNode(state.root, ['home', 'moon'])
    expect(home?.type).toBe('dir')
    expect(run(state, 'ls')).toContain('Projects/')
    expect(run(state, 'ls')).toContain('Pictures/')
    expect(run(state, 'ls')).toContain('Desktop/')
    expect(
      getNode(state.root, resolvePath([], '~/Projects/portfolio-website/README.md'))?.type,
    ).toBe('file')
    expect(getNode(state.root, resolvePath([], '~/Documents/CV.pdf'))).toMatchObject({
      kind: 'pdf',
    })
    expect(getNode(state.root, resolvePath([], '~/Pictures/Moon.jpeg'))).toMatchObject({
      kind: 'image',
    })
  })

  it('keeps terminal-friendly (space-free) names so Tab completion produces valid commands', () => {
    const state = fresh()
    const documents = getNode(state.root, resolvePath([], '~/Documents'))
    expect(
      documents?.type === 'dir' && Object.keys(documents.children).some((n) => n.includes(' ')),
    ).toBe(false)
  })
})

describe('file operations', () => {
  it('creates, writes, appends and reads files', () => {
    const state = fresh()
    expect(makeDirectory(state, resolvePath(state.cwd, 'work')).ok).toBe(true)
    expect(makeDirectory(state, resolvePath(state.cwd, 'work')).ok).toBe(false)
    expect(createEmptyFile(state, resolvePath(state.cwd, 'work/notes.txt')).ok).toBe(true)
    expect(run(state, 'echo hello > work/notes.txt')).toBe('')
    expect(run(state, 'cat work/notes.txt')).toBe('hello')
    expect(run(state, 'echo again >> work/notes.txt')).toBe('')
    expect(run(state, 'cat work/notes.txt')).toBe('hello\nagain')
    expect(run(state, 'cat missing.txt')).toContain('No such file')
    expect(run(state, 'cat Projects')).toContain('Is a directory')
  })

  it('guards binary files', () => {
    const state = fresh()
    expect(run(state, 'cat ~/Pictures/Moon.jpeg')).toContain('Binary file')
  })

  it('writes only into existing directories and never overwrites a directory', () => {
    const state = fresh()
    expect(writeTextFile(state, ['nope', 'x.txt'], 'a').ok).toBe(false)
    expect(writeTextFile(state, ['home', 'moon', 'Projects'], 'a').ok).toBe(false)
    expect(writeTextFile(state, ['home', 'moon', 'new.txt'], 'a').ok).toBe(true)
  })
})

describe('trash integration', () => {
  it('rm moves to Trash and the item can be restored', () => {
    const state = fresh()
    run(state, 'touch keep.txt')
    expect(run(state, 'rm keep.txt')).toContain('Trash')
    expect(state.trash).toHaveLength(1)
    expect(run(state, 'cat keep.txt')).toContain('No such file')
    expect(run(state, 'trash-list')).toContain('keep.txt')
    expect(restoreFromTrash(state, state.trash[0].id).ok).toBe(true)
    expect(state.trash).toHaveLength(0)
    expect(getNode(state.root, ['home', 'moon', 'keep.txt'])).toMatchObject({ type: 'file' })
  })

  it('refuses to restore over an existing name', () => {
    const state = fresh()
    run(state, 'touch dup.txt')
    run(state, 'rm dup.txt')
    run(state, 'touch dup.txt')
    expect(restoreFromTrash(state, state.trash[0].id)).toMatchObject({ ok: false })
  })

  it('rm -rf deletes forever', () => {
    const state = fresh()
    run(state, 'mkdir scratch')
    run(state, 'touch scratch/a.txt')
    expect(run(state, 'rm -rf scratch')).toBe('')
    expect(state.trash).toHaveLength(0)
    expect(run(state, 'ls')).not.toContain('scratch')
  })

  it('refuses to remove protected directories regardless of flags', () => {
    const state = fresh()
    expect(run(state, 'rm ~')).toContain('Permission denied')
    expect(run(state, 'rm -rf ~')).toContain('Permission denied')
    expect(run(state, 'rm -rf /home')).toContain('Permission denied')
    expect(run(state, 'rm -rf ~/Desktop')).toContain('Permission denied')
    expect(permanentlyDelete(state, ['home', 'moon']).ok).toBe(false)
    expect(trashNode(state, ['home', 'moon']).ok).toBe(false)
  })

  it('requires -r for non-empty directories', () => {
    const state = fresh()
    run(state, 'mkdir full')
    run(state, 'touch full/x.txt')
    expect(run(state, 'rm full')).toContain('use rm -r')
    expect(run(state, 'rm -r full')).toContain('Trash')
    expect(state.trash).toHaveLength(1)
  })

  it('resets cwd to home when the current directory is removed', () => {
    const state = fresh()
    run(state, 'mkdir gone')
    run(state, 'cd gone')
    expect(formatPath(state.cwd)).toBe('/home/moon/gone')
    // `rm` is relative to the cwd like a real shell, so target the absolute path
    expect(run(state, 'rm -r ~/gone')).toContain('Trash')
    expect(formatPath(state.cwd)).toBe('/home/moon')
  })
})

describe('tab completion', () => {
  it('completes commands', () => {
    const state = fresh()
    expect(autocompleteInput(state, 'tr', ['theme'])).toBe('tree ')
    expect(autocompleteInput(state, 'the', ['theme'])).toBe('theme ')
  })

  it('completes files and folders in the cwd', () => {
    const state = fresh()
    expect(autocompleteInput(state, 'cat R', [])).toBe('cat README.md')
    expect(autocompleteInput(state, 'cd Pro', [])).toBe('cd Projects/')
    run(state, 'cd Projects')
    expect(autocompleteInput(state, 'cd ../Pic', [])).toBe('cd ../Pictures/')
    expect(autocompleteInput(state, 'cat ~/Documents/mo', [])).toBe(
      'cat ~/Documents/motion-notes.url',
    )
  })

  it('expands .. and leaves unknown input untouched', () => {
    const state = fresh()
    expect(autocompleteInput(state, 'cd ..', [])).toBe('cd ../')
    expect(autocompleteInput(state, 'cat zzz', [])).toBe('cat zzz')
  })
})
