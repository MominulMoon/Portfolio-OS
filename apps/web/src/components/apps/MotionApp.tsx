import { useEffect, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Code,
  FileText,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Plus,
  Quote,
  Strikethrough,
  Trash2,
} from 'lucide-react'

interface MotionPage {
  id: string
  title: string
  content: string
  updatedAt: string
}

const DEFAULT_PAGES: MotionPage[] = [
  {
    id: 'welcome',
    title: 'Welcome to Motion',
    content:
      '<h1>Welcome to Motion</h1><p>Your Notion-style workspace inside Ubuntu Portfolio, powered by <strong>Tiptap</strong>.</p><ul><li>Use the toolbar above or Markdown shortcuts (<code>#</code>, <code>-</code>, <code>**bold**</code>, <code>```</code>).</li><li>All notes save automatically in your browser.</li></ul><blockquote>Built for MD Moon Babu — RUET CSE.</blockquote>',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ideas',
    title: 'Project Roadmap',
    content:
      '<h2>Upcoming Portfolio Ideas</h2><ol><li>Connect Motion pages to PostgreSQL via Hono API</li><li>Add terminal custom commands</li><li>Deploy frontend &amp; API to production</li></ol>',
    updatedAt: new Date().toISOString(),
  },
]

const STORAGE_KEY = 'ub-motion-pages'

function loadPages(): MotionPage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PAGES
    const parsed = JSON.parse(raw) as MotionPage[]
    return parsed.length > 0 ? parsed : DEFAULT_PAGES
  } catch {
    return DEFAULT_PAGES
  }
}

export function MotionApp() {
  const [pages, setPages] = useState<MotionPage[]>(loadPages)
  const [activeId, setActiveId] = useState<string>(() => loadPages()[0].id)

  const activePage = pages.find((p) => p.id === activeId) ?? pages[0]

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pages))
  }, [pages])

  const editor = useEditor({
    extensions: [StarterKit],
    content: activePage.content,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML()
      setPages((prev) =>
        prev.map((page) =>
          page.id === activePage.id
            ? { ...page, content: html, updatedAt: new Date().toISOString() }
            : page,
        ),
      )
    },
  })

  useEffect(() => {
    if (editor && editor.getHTML() !== activePage.content) {
      editor.commands.setContent(activePage.content)
    }
  }, [activePage.id, editor])

  function createPage() {
    const page: MotionPage = {
      id: `page-${Date.now()}`,
      title: 'Untitled',
      content: '<p>Start writing...</p>',
      updatedAt: new Date().toISOString(),
    }
    setPages((prev) => [...prev, page])
    setActiveId(page.id)
  }

  function deletePage(id: string) {
    if (pages.length <= 1) return
    setPages((prev) => {
      const next = prev.filter((p) => p.id !== id)
      if (activeId === id) setActiveId(next[0].id)
      return next
    })
  }

  function updateTitle(title: string) {
    setPages((prev) =>
      prev.map((page) =>
        page.id === activePage.id
          ? { ...page, title, updatedAt: new Date().toISOString() }
          : page,
      ),
    )
  }

  const toolbarItems = [
    {
      label: 'Heading 1',
      icon: Heading1,
      active: editor?.isActive('heading', { level: 1 }),
      run: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      label: 'Heading 2',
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
      label: 'Strikethrough',
      icon: Strikethrough,
      active: editor?.isActive('strike'),
      run: () => editor?.chain().focus().toggleStrike().run(),
    },
    {
      label: 'Bullet List',
      icon: List,
      active: editor?.isActive('bulletList'),
      run: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      label: 'Ordered List',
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
      label: 'Code Block',
      icon: Code,
      active: editor?.isActive('codeBlock'),
      run: () => editor?.chain().focus().toggleCodeBlock().run(),
    },
  ]

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-[#191919] text-foreground">
      <aside className="flex sm:w-52 shrink-0 flex-col border-b sm:border-b-0 sm:border-r border-white/10 bg-[#202020] p-2.5">
        <div className="mb-3 flex items-center justify-between px-1.5">
          <div className="flex items-center gap-2">
            <img src="/themes/Yaru/apps/motion.svg" alt="Motion" className="size-5" />
            <span className="text-xs font-semibold text-white">Moon&apos;s Motion</span>
          </div>
          <button
            type="button"
            onClick={createPage}
            title="New Page"
            className="rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Plus className="size-4" />
          </button>
        </div>

        <div className="flex sm:flex-col gap-1 overflow-x-auto">
          {pages.map((page) => {
            const selected = page.id === activePage.id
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
                {pages.length > 1 ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      deletePage(page.id)
                    }}
                    title="Delete Page"
                    className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-muted-foreground hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="size-3" />
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-1 border-b border-white/10 bg-[#1f1f1f] px-3 py-1.5">
          {toolbarItems.map(({ label, icon: Icon, active, run }) => (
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
          ))}
        </div>

        <div className="window-scroll flex-1 overflow-y-auto px-8 py-6">
          <div className="mx-auto max-w-2xl">
            <input
              type="text"
              value={activePage.title}
              onChange={(e) => updateTitle(e.target.value)}
              placeholder="Untitled"
              className="mb-4 w-full bg-transparent text-2xl font-bold text-white placeholder:text-white/30 focus:outline-none"
            />
            <div className="tiptap-content min-h-[300px] text-sm text-foreground/90">
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
