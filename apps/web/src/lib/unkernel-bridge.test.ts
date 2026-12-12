import { describe, expect, it } from 'vitest'
import { buildDockerCliInstallCommand, formatBootProgress, vfsDirToFsTree } from './unkernel-bridge'
import type { FsDir } from './vfs'

describe('vfsDirToFsTree', () => {
  it('converts nested directories, text files, links, and binary placeholders', () => {
    const dir: FsDir = {
      type: 'dir',
      children: {
        'README.md': { type: 'file', content: 'hello world', kind: 'text' },
        Documents: {
          type: 'dir',
          children: {
            'site.url': { type: 'file', content: '', kind: 'link', href: 'https://example.com' },
            'photo.jpg': { type: 'file', content: '', kind: 'image', src: '/images/photo.jpg' },
          },
        },
      },
    }

    expect(vfsDirToFsTree(dir)).toEqual({
      'README.md': 'hello world',
      Documents: {
        'site.url': 'https://example.com\n',
        'photo.jpg': '[binary asset: /images/photo.jpg]\n',
      },
    })
  })
})

describe('formatBootProgress', () => {
  it('formats download progress with MB and percentage', () => {
    expect(
      formatBootProgress({
        stage: 'download',
        what: 'kernel',
        url: 'unkernel.wasm',
        loaded: 5 * 1024 * 1024,
        total: 10 * 1024 * 1024,
        done: false,
      }),
    ).toBe('Downloading Linux kernel (5.0 / 10.0 MB, 50%)...')
  })

  it('formats compile and start stages', () => {
    expect(formatBootProgress({ stage: 'compile' })).toBe(
      'Compiling Linux 7.x WebAssembly kernel...',
    )
    expect(formatBootProgress({ stage: 'compiled', ms: 142.4, memory64: false })).toBe(
      'Compiled kernel in 142 ms...',
    )
    expect(formatBootProgress({ stage: 'start', cmdline: 'console=hvc0' })).toBe(
      'Booting Linux 7.x...',
    )
  })
})

describe('buildDockerCliInstallCommand', () => {
  it('enables community repo and installs docker-cli without DOCKER_HOST', () => {
    const cmd = buildDockerCliInstallCommand()
    expect(cmd).toContain('/etc/apk/repositories')
    expect(cmd).toContain('apk update && apk add --no-cache docker-cli')
    expect(cmd).toContain('docker --version')
    expect(cmd).not.toContain('DOCKER_HOST')
  })

  it('exports and persists DOCKER_HOST when provided', () => {
    const cmd = buildDockerCliInstallCommand('tcp://docker.example:2376')
    expect(cmd).toContain("export DOCKER_HOST='tcp://docker.example:2376'")
    expect(cmd).toContain('/etc/profile.d/docker.sh')
  })
})
