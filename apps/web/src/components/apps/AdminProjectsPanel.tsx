import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Save, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'

interface DbProjectRow {
  id: number
  slug: string
  title: string
  summary: string
  imageUrl: string | null
  techStack: string[]
  displayOrder: number
}

interface AdminProjectsPanelProps {
  token: string
  onChanged: () => void
}

async function compressImageFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const maxWidth = 900
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/webp', 0.82)
}

export function AdminProjectsPanel({ token, onChanged }: AdminProjectsPanelProps) {
  const [projects, setProjects] = useState<DbProjectRow[]>([])
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [techInput, setTechInput] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [repoUrl, setRepoUrl] = useState('')
  const [liveUrl, setLiveUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  async function loadProjects() {
    try {
      const res = await api.api.projects.$get()
      if (!res.ok) return
      const data = await res.json()
      setProjects(data.projects)
    } catch {
      // ignore if offline
    }
  }

  useEffect(() => {
    void loadProjects()
  }, [])

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setErrorMsg('')
    try {
      const dataUrl = await compressImageFile(file)
      setImageUrl(dataUrl)
    } catch {
      setErrorMsg('Could not read selected image file.')
    }
  }

  async function handleAddProject(event: FormEvent) {
    event.preventDefault()
    setStatusMsg('')
    setErrorMsg('')
    setSaving(true)

    const slug = `${title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-4)}`

    const techStack = techInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    try {
      const res = await api.api.projects.$post(
        {
          json: {
            slug,
            title,
            summary,
            techStack,
            ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
            ...(repoUrl.trim() ? { repoUrl: repoUrl.trim() } : {}),
            ...(liveUrl.trim() ? { liveUrl: liveUrl.trim() } : {}),
            featured: true,
          },
        },
        { headers: { Authorization: `Bearer ${token}` } },
      )

      if (!res.ok) {
        setErrorMsg('Failed to upload project. Verify Postgres connection and URLs.')
        return
      }

      setTitle('')
      setSummary('')
      setTechInput('')
      setImageUrl('')
      setRepoUrl('')
      setLiveUrl('')
      setStatusMsg('Project uploaded to PostgreSQL.')
      onChanged()
      await loadProjects()
    } catch {
      setErrorMsg('Could not reach the Hono API server.')
    } finally {
      setSaving(false)
    }
  }

  async function moveProject(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= projects.length) return

    const reordered = [...projects]
    const [item] = reordered.splice(index, 1)
    reordered.splice(target, 0, item)
    setProjects(reordered)

    const res = await api.api.projects.reorder.$put(
      { json: { orderedIds: reordered.map((p) => p.id) } },
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (res.ok) {
      setStatusMsg('Project order saved to PostgreSQL.')
      onChanged()
    } else {
      setErrorMsg('Failed to save project order.')
      await loadProjects()
    }
  }

  async function handleDelete(id: number) {
    setStatusMsg('')
    setErrorMsg('')
    const res = await api.api.projects[':id'].$delete(
      { param: { id: String(id) } },
      { headers: { Authorization: `Bearer ${token}` } },
    )
    if (res.ok) {
      setStatusMsg('Project deleted from PostgreSQL.')
      onChanged()
      await loadProjects()
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      {statusMsg ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {statusMsg}
        </p>
      ) : null}
      {errorMsg ? (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {errorMsg}
        </p>
      ) : null}

      <form
        onSubmit={handleAddProject}
        className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-4"
      >
        <h2 className="text-sm font-semibold text-white">Add New Project</h2>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Project title"
          className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
        />
        <textarea
          required
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Short project description"
          className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
        />
        <input
          value={techInput}
          onChange={(e) => setTechInput(e.target.value)}
          placeholder="Tech stack (comma separated, e.g. React, Hono, Postgres)"
          className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
        />

        {/* Local image upload or URL */}
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/15 cursor-pointer">
              <ImagePlus className="size-3.5 text-ub-orange" />
              <span>Upload Image</span>
              <input type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
            </label>
            <input
              value={imageUrl.startsWith('data:') ? '' : imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Or paste Image URL (https://...)"
              className="flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
            />
          </div>

          {imageUrl ? (
            <div className="relative inline-block overflow-hidden rounded-lg border border-white/15">
              <img src={imageUrl} alt="Preview" className="h-28 w-48 object-cover" />
              <button
                type="button"
                onClick={() => setImageUrl('')}
                className="absolute top-1 right-1 rounded-full bg-black/75 p-1 text-white hover:bg-red-500 cursor-pointer"
                title="Remove image"
              >
                <X className="size-3" />
              </button>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="GitHub Repo URL"
            className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
          />
          <input
            type="url"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="Live Demo URL (optional)"
            className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
          />
        </div>

        <Button type="submit" size="sm" disabled={saving}>
          <Save className="size-3.5" />
          {saving ? 'Uploading...' : 'Upload Project'}
        </Button>
      </form>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Database Projects ({projects.length}) — Use arrows to reorder
        </h3>
        {projects.map((proj, index) => (
          <div
            key={proj.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-xs"
          >
            <div className="flex min-w-0 items-center gap-3">
              {proj.imageUrl ? (
                <img
                  src={proj.imageUrl}
                  alt={proj.title}
                  className="size-10 shrink-0 rounded object-cover border border-white/10"
                />
              ) : null}
              <div className="min-w-0">
                <div className="truncate font-semibold text-white">{proj.title}</div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {proj.techStack.join(', ')}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => void moveProject(index, -1)}
                className="rounded p-1.5 text-muted-foreground hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                title="Move Up"
              >
                <ArrowUp className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={index === projects.length - 1}
                onClick={() => void moveProject(index, 1)}
                className="rounded p-1.5 text-muted-foreground hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                title="Move Down"
              >
                <ArrowDown className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(proj.id)}
                className="rounded p-1.5 text-muted-foreground hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                title="Delete project"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
