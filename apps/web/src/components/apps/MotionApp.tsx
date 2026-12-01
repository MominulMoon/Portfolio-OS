import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Code,
  FileText,
  Globe,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Lock,
  Plus,
  Quote,
  Strikethrough,
  Trash2,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

interface MotionPage {
  id: number
  title: string
  content: string
  published: boolean
  updatedAt: string
}

export function MotionApp() {
  const { authMode, adminToken } = useDesktop()
  const isAdmin = authMode === 'admin' && Boolean(adminToken)

  const [pages, setPages] = useState<MotionPage[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved')
  const saveTimerRef = useRef<number | null>(null)
  const activeIdRef = useRef<number | null>(null)

  const activePage = pages.find((p) => p.id === activeId) ?? pages[0] ?? null
  activeIdRef.current = activePage?.id ?? null

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    }
  }, [])

  async function fetchPages() {
    setLoading(true)
    try {
      const res = await api.api.motion.$get(
        {},
        isAdmin && adminToken ? { headers: { Authorization: `Bearer ${adminToken}` } } : undefined,
      )
      if (!res.ok) return
      const data = await res.json()
      setPages(data.pages)
      if (data.pages.length > 0 && !data.pages.some((p) => p.id === activeId)) {
        setActiveId(data.pages[0].id)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchPages()
  }, [isAdmin, adminToken])

  function scheduleSave(
    pageId: number,
    patch: { title?: string; content?: string; published?: boolean },
  ) {
    if (!isAdmin || !adminToken) return
    setSaveState('saving')
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await api.api.motion[':id'].$put(
          { param: { id: String(pageId) }, json: patch },
          { headers: { Authorization: `Bearer ${adminToken}` } },
        )
      } finally {
        setSaveState('saved')
      }
    }, 450)
  }

  const editor = useEditor({
    extensions: [StarterKit],
    content: activePage?.content ?? '',
    editable: isAdmin,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      const currentId = activeIdRef.current
      if (!isAdmin || !currentId) return
      const html = ed.getHTML()
      setPages((prev) => prev.map((p) => (p.id === currentId ? { ...p, content: html } : p)))
      scheduleSave(currentId, { content: html })
    },
  })

  useEffect(() => {
    if (!editor) return
    editor.setEditable(isAdmin)
  }, [editor, isAdmin])

  useEffect(() => {
    if (editor && activePage && editor.getHTML() !== activePage.content) {
      editor.commands.setContent(activePage.content, { emitUpdate: false })
    }
  }, [activePage?.id, editor])

  async function createPage() {
    if (!isAdmin || !adminToken) return
    const res = await api.api.motion.$post(
      {
        json: {
          title: 'Untitled Note',
          content: '<h1>Untitled Note</h1><p>Start writing...</p>',
          published: false,
        },
      },
      { headers: { Authorization: `Bearer ${adminToken}` } },
    )
    if (!res.ok) return
    const data = await res.json()
    setPages((prev) => [data.page, ...prev])
    setActiveId(data.page.id)
  }

  async function deletePage(id: number) {
    if (!isAdmin || !adminToken) return
    const res = await api.api.motion[':id'].$delete(
      { param: { id: String(id) } },
      { headers: { Authorization: `Bearer ${adminToken}` } },
    )
    if (!res.ok) return
    setPages((prev) => {
      const next = prev.filter((p) => p.id !== id)
      if (activeId === id) setActiveId(next[0]?.id ?? null)
      return next
    })
  }

  async function togglePublish() {
    if (!isAdmin || !adminToken || !activePage) return
    const nextPublished = !activePage.published
    setPages((prev) =>
      prev.map((p) => (p.id === activePage.id ? { ...p, published: nextPublished } : p)),
    )
    await api.api.motion[':id'].$put(
      { param: { id: String(activePage.id) }, json: { published: nextPublished } },
      { headers: { Authorization: `Bearer ${adminToken}` } },
    )
  }

  function updateTitle(title: string) {
    if (!isAdmin || !activePage) return
    setPages((prev) => prev.map((p) => (p.id === activePage.id ? { ...p, title } : p)))
    scheduleSave(activePage.id, { title })
  }

  const toolbarItems = [
    {
      label: 'H1',
      icon: Heading1,
      active: editor?.isActive('heading', { level: 1 }),
      run: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      label: 'H2',
      icon: Heading2,
      active: editor?.isActive('heading', { level: 2 }),
      run: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: 'Bold',
      icon: Bold,
      active: editor?.isActive('bold'),
      run: () => editor?.chain().focus().toggleBold().run(),
    },
    {
      label: 'Italic',
      icon: Italic,
      active: editor?.isActive('italic'),
      run: () => editor?.chain().focus().toggleItalic().run(),
    },
    {
      label: 'Strike',
      icon: Strikethrough,
      active: editor?.isActive('strike'),
      run: () => editor?.chain().focus().toggleStrike().run(),
    },
    {
      label: 'Bullets',
      icon: List,
      active: editor?.isActive('bulletList'),
      run: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      label: 'Numbers',
      icon: ListOrdered,
      active: editor?.isActive('orderedList'),
      run: () => editor?.chain().focus().toggleOrderedList().run(),
    },
    {
      label: 'Quote',
      icon: Quote,
      active: editor?.isActive('blockquote'),
      run: () => editor?.chain().focus().toggleBlockquote().run(),
    },
    {
      label: 'Code',
      icon: Code,
      active: editor?.isActive('codeBlock'),
      run: () => editor?.chain().focus().toggleCodeBlock().run(),
    },
  ]

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-[#191919] text-foreground">
      <aside className="flex sm:w-56 shrink-0 flex-col border-b sm:border-b-0 sm:border-r border-white/10 bg-[#202020] p-2.5">
        <div className="mb-3 flex items-center justify-between px-1.5">
          <div className="flex items-center gap-2">
            <img src="/themes/Yaru/apps/motion.svg" alt="Motion" className="size-5" />
            <span className="text-xs font-semibold text-white">Moon&apos;s Motion</span>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => void createPage()}
              title="New Page"
              className="rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Plus className="size-4" />
            </button>
          ) : null}
        </div>

        <div className="flex sm:flex-col gap-1 overflow-x-auto">
          {pages.map((page) => {
            const selected = page.id === activePage?.id
            return (
              <div
                key={page.id}
                onClick={() => setActiveId(page.id)}
                className={`group flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition cursor-pointer ${
                  selected
                    ? 'bg-white/12 text-white font-medium'
                    : 'text-muted-foreground hover:bg-white/5 hover:text-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="size-3.5 shrink-0" />
                  <span className="truncate">{page.title || 'Untitled'}</span>
                </div>
                <div className="flex items-center gap-1">
                  {isAdmin ? (
                    page.published ? (
                      <Globe className="size-3 text-emerald-400" />
                    ) : (
                      <Lock className="size-3 text-white/35" />
                    )
                  ) : null}
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void deletePage(page.id)
                      }}
                      title="Delete Page"
                      className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-muted-foreground hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        {activePage ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1f1f1f] px-3 py-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {isAdmin ? (
                  toolbarItems.map(({ label, icon: Icon, active, run }) => (
                    <button
                      key={label}
                      type="button"
                      title={label}
                      onClick={run}
                      className={`rounded p-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-ub-orange text-white'
                          : 'text-muted-foreground hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="size-3.5" />
                    </button>
                  ))
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    Published Devlog · Read-only
                  </span>
                )}
              </div>

              {isAdmin ? (
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-muted-foreground">
                    {saveState === 'saving' ? 'Saving...' : 'Saved to DB'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void togglePublish()}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition cursor-pointer ${
                      activePage.published
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-white/10 text-white/75 border border-white/15 hover:bg-white/15'
                    }`}
                  >
                    {activePage.published ? (
                      <Globe className="size-3" />
                    ) : (
                      <Lock className="size-3" />
                    )}
                    {activePage.published ? 'Published' : 'Draft'}
                  </button>
                </div>
              ) : null}
            </div>

            <div className="window-scroll flex-1 overflow-y-auto px-8 py-6">
              <div className="mx-auto max-w-2xl">
                {isAdmin ? (
                  <input
                    type="text"
                    value={activePage.title}
                    onChange={(e) => updateTitle(e.target.value)}
                    placeholder="Untitled"
                    className="mb-4 w-full bg-transparent text-2xl font-bold text-white placeholder:text-white/30 focus:outline-none"
                  />
                ) : (
                  <h1 className="mb-4 text-2xl font-bold text-white">{activePage.title}</h1>
                )}
                <div className="tiptap-content min-h-[280px] text-sm text-foreground/90">
                  <EditorContent editor={editor} />
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-muted-foreground">
            {loading
              ? 'Loading Motion pages from PostgreSQL...'
              : isAdmin
                ? 'No notes yet. Click + in the sidebar to create your first note.'
                : 'No published notes yet. Log in as Admin to publish your first Motion page.'}
          </div>
        )}
      </div>
    </div>
  )
}
