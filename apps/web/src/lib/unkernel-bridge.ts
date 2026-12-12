import type { BootProgress, FsTree, MemoryFs, MemoryFsChange } from 'unkernel/web'
import {
  type FsDir,
  type FsNode,
  HOME_PARTS,
  makeDirectory,
  mutateShell,
  trashNode,
  writeTextFile,
} from '@/lib/vfs'

/** Convert a portfolio VFS directory into an unkernel FsTree for 9p mounting. */
export function vfsDirToFsTree(node: FsDir): FsTree {
  const tree: FsTree = {}
  for (const [name, child] of Object.entries(node.children)) {
    if (child.type === 'dir') {
      tree[name] = vfsDirToFsTree(child)
    } else {
      tree[name] = vfsFileContent(child)
    }
  }
  return tree
}

function vfsFileContent(node: Exclude<FsNode, FsDir>): string {
  if (node.content) return node.content
  if (node.href) return `${node.href}\n`
  if (node.src) return `[binary asset: ${node.src}]\n`
  return ''
}

function splitRelative(relPath: string): string[] {
  return relPath.split('/').filter(Boolean)
}

/**
 * Mirror guest writes inside the mounted `/home/<user>` 9p directory back into
 * the desktop's shared VFS so changes appear live in the Files and Trash apps.
 */
export function syncMemoryFsChangeToVfs(
  change: MemoryFsChange,
  memFs: MemoryFs,
  mountRootParts: string[] = HOME_PARTS,
): void {
  const relParts = splitRelative(change.path)
  if (relParts.length === 0) return
  const targetParts = [...mountRootParts, ...relParts]

  mutateShell((snapshot) => {
    switch (change.type) {
      case 'mkdir': {
        // Ensure intermediate parents exist before creating the directory.
        for (let i = 1; i <= relParts.length; i += 1) {
          makeDirectory(snapshot, [...mountRootParts, ...relParts.slice(0, i)])
        }
        break
      }
      case 'create':
      case 'write':
      case 'truncate': {
        for (let i = 1; i < relParts.length; i += 1) {
          makeDirectory(snapshot, [...mountRootParts, ...relParts.slice(0, i)])
        }
        let text = ''
        try {
          text = memFs.readText(change.path)
        } catch {
          text = ''
        }
        writeTextFile(snapshot, targetParts, text)
        break
      }
      case 'remove': {
        trashNode(snapshot, targetParts)
        break
      }
      case 'rename': {
        if (!change.to) break
        const toParts = splitRelative(change.to)
        if (toParts.length === 0) break
        const stat = memFs.stat(change.to)
        trashNode(snapshot, targetParts)
        if (stat?.type === 'dir') {
          makeDirectory(snapshot, [...mountRootParts, ...toParts])
        } else {
          let text = ''
          try {
            text = memFs.readText(change.to)
          } catch {
            text = ''
          }
          writeTextFile(snapshot, [...mountRootParts, ...toParts], text)
        }
        break
      }
      default:
        break
    }
  })
}

/** Shell-safe single-quoted literal for POSIX sh. */
function shQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`
}

/**
 * POSIX sh command to enable Alpine's community repository (idempotently),
 * install `docker-cli`, and optionally configure `DOCKER_HOST`.
 */
export function buildDockerCliInstallCommand(dockerHost?: string): string {
  const host = dockerHost?.trim()
  const steps = [
    `awk '/\\/main$/{print; sub(/\\/main$/, "/community"); print; next} 1' /etc/apk/repositories | awk '!seen[$0]++' > /tmp/apk-repos && mv /tmp/apk-repos /etc/apk/repositories`,
    'apk update && apk add --no-cache docker-cli',
  ]
  if (host) {
    const quoted = shQuote(host)
    steps.push(
      `mkdir -p /etc/profile.d && printf 'export DOCKER_HOST=%s\\n' ${quoted} > /etc/profile.d/docker.sh`,
      `export DOCKER_HOST=${quoted}`,
    )
  }
  steps.push('docker --version')
  return steps.join(' && ')
}

/** Human-readable status string for unkernel boot stages. */
export function formatBootProgress(progress: BootProgress): string {
  switch (progress.stage) {
    case 'worker':
      return 'Starting kernel worker...'
    case 'download': {
      if (progress.total && progress.total > 0) {
        const pct = Math.min(100, Math.round((progress.loaded / progress.total) * 100))
        const mb = (progress.loaded / (1024 * 1024)).toFixed(1)
        const totalMb = (progress.total / (1024 * 1024)).toFixed(1)
        return `Downloading Linux kernel (${mb} / ${totalMb} MB, ${pct}%)...`
      }
      return 'Downloading Linux kernel...'
    }
    case 'compile':
      return 'Compiling Linux 7.x WebAssembly kernel...'
    case 'compiled':
      return `Compiled kernel in ${Math.round(progress.ms)} ms...`
    case 'memory':
      return 'Allocating guest memory...'
    case 'instantiate':
      return 'Instantiating kernel...'
    case 'start':
      return 'Booting Linux 7.x...'
    default:
      return 'Booting Linux 7.x...'
  }
}
