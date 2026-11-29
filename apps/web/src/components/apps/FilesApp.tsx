import { useState } from 'react'
import { FileText, Folder, Home, Image as ImageIcon } from 'lucide-react'
import { PROFILE } from '@/config/profile'
import { useDesktop } from '@/state/desktop-store'

type FolderKey = 'home' | 'projects' | 'documents' | 'pictures'

export function FilesApp() {
  const { openApp } = useDesktop()
  const [folder, setFolder] = useState<FolderKey>('home')
  const [previewImg, setPreviewImg] = useState<{ title: string; src: string } | null>(null)

  const sidebarItems: Array<{ id: FolderKey; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'projects', label: 'Projects', icon: Folder },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'pictures', label: 'Pictures', icon: ImageIcon },
  ]

  const pictures = [
    { title: 'Moon.jpeg', src: '/images/profile/Moon.jpeg' },
    { title: 'Moon2.jpeg', src: '/images/profile/Moon2.jpeg' },
    ...PROFILE.projects
      .filter((p) => p.image)
      .map((p) => ({ title: `${p.slug}.png`, src: p.image! })),
  ]

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-[#1e1e20] text-foreground">
      <aside className="flex sm:w-44 shrink-0 flex-row sm:flex-col border-b sm:border-b-0 sm:border-r border-white/10 bg-[#252528] p-2 gap-1">
        {sidebarItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setFolder(id)
              setPreviewImg(null)
            }}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              folder === id ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
            }`}
          >
            <Icon className="size-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="border-b border-white/10 bg-black/20 px-4 py-2 font-mono text-xs text-muted-foreground">
          /home/{PROFILE.username}/{folder === 'home' ? '' : folder}
        </div>

        <div className="window-scroll flex-1 overflow-y-auto p-5">
          {previewImg ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setPreviewImg(null)}
                className="rounded bg-white/10 px-2.5 py-1 text-xs hover:bg-white/20 cursor-pointer"
              >
                ← Back to Pictures
              </button>
              <img
                src={previewImg.src}
                alt={previewImg.title}
                className="max-h-96 rounded-xl border border-white/15 object-contain"
              />
              <div className="text-xs text-muted-foreground">{previewImg.title}</div>
            </div>
          ) : folder === 'home' ? (
            <div className="grid grid-cols-3 gap-4 sm:grid-cols-4">
              {(['projects', 'documents', 'pictures'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onDoubleClick={() => setFolder(key)}
                  onClick={() => setFolder(key)}
                  className="flex flex-col items-center gap-1.5 rounded-xl p-3 text-center hover:bg-white/10 cursor-pointer"
                >
                  <img src="/themes/Yaru/system/folder.png" alt={key} className="size-12" />
                  <span className="capitalize text-xs">{key}</span>
                </button>
              ))}
            </div>
          ) : folder === 'projects' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {PROFILE.projects.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => {
                    if (p.repoUrl) window.open(p.repoUrl, '_blank', 'noopener,noreferrer')
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-black/20 p-3 text-center hover:border-ub-orange/50 hover:bg-white/5 cursor-pointer"
                >
                  <img src="/themes/Yaru/system/folder.png" alt={p.title} className="size-11" />
                  <span className="line-clamp-1 text-xs font-medium text-white">{p.title}</span>
                  <span className="text-[10px] text-muted-foreground">{p.techStack.slice(0, 2).join(', ')}</span>
                </button>
              ))}
            </div>
          ) : folder === 'documents' ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <a
                href={PROFILE.resumeUrl}
                target="_blank"
                rel="noreferrer"
                className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-black/20 p-3 text-center hover:border-ub-orange/50"
              >
                <FileText className="size-11 text-ub-orange" />
                <span className="text-xs text-white">CV.pdf</span>
              </a>
              <button
                type="button"
                onClick={() => openApp('motion')}
                className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-black/20 p-3 text-center hover:border-ub-orange/50 cursor-pointer"
              >
                <img src="/themes/Yaru/apps/motion.svg" alt="Motion Notes" className="size-11" />
                <span className="text-xs text-white">Motion Notes</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pictures.map((pic) => (
                <button
                  key={pic.title}
                  type="button"
                  onClick={() => setPreviewImg(pic)}
                  className="overflow-hidden rounded-xl border border-white/10 bg-black/25 text-left hover:border-ub-orange/50 cursor-pointer"
                >
                  <img src={pic.src} alt={pic.title} className="h-24 w-full object-cover" />
                  <div className="truncate px-2 py-1 text-[11px] text-muted-foreground">{pic.title}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
