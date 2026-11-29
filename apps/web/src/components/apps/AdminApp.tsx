import { useEffect, useState, type FormEvent } from 'react'
import { BarChart3, FolderPlus, Inbox, MessageSquare, RotateCcw, Save, Trash2, UserCog } from 'lucide-react'
import {
  AdminAnalyticsPanel,
  AdminGuestbookPanel,
  AdminInboxPanel,
} from '@/components/apps/AdminPanels'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

interface DbProjectRow {
  id: number
  slug: string
  title: string
  summary: string
  techStack: string[]
}

export function AdminApp() {
  const {
    authMode,
    adminToken,
    profile,
    setProfileData,
    bumpProjectsVersion,
    resetIconPositions,
  } = useDesktop()

  const [tab, setTab] = useState<'projects' | 'profile' | 'inbox' | 'guestbook' | 'analytics'>('projects')
  const [dbProjects, setDbProjects] = useState<DbProjectRow[]>([])
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Project form
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [techInput, setTechInput] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [repoUrl, setRepoUrl] = useState('')
  const [liveUrl, setLiveUrl] = useState('')
  const [saving, setSaving] = useState(false)

  // Profile form
  const [fullName, setFullName] = useState(profile.fullName)
  const [role, setRole] = useState(profile.role)
  const [location, setLocation] = useState(profile.location)
  const [email, setEmail] = useState(profile.email)
  const [phone, setPhone] = useState(profile.phone)
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl)
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl)
  const [codeforcesUrl, setCodeforcesUrl] = useState(profile.codeforcesUrl)
  const [bioText, setBioText] = useState(profile.bio.join('\n\n'))

  async function loadDbProjects() {
    try {
      const res = await api.api.projects.$get()
      if (!res.ok) return
      const data = await res.json()
      setDbProjects(data.projects)
    } catch {
      // ignore if offline
    }
  }

  useEffect(() => {
    void loadDbProjects()
  }, [])

  if (authMode !== 'admin' || !adminToken) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
        Admin access required. Log in as Admin from the login screen.
      </div>
    )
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
        { headers: { Authorization: `Bearer ${adminToken}` } },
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
      bumpProjectsVersion()
      await loadDbProjects()
    } catch {
      setErrorMsg('Could not reach the Hono API server.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteProject(id: number) {
    if (!adminToken) return
    setStatusMsg('')
    setErrorMsg('')
    const res = await api.api.projects[':id'].$delete(
      { param: { id: String(id) } },
      { headers: { Authorization: `Bearer ${adminToken}` } },
    )
    if (res.ok) {
      setStatusMsg('Project deleted from PostgreSQL.')
      bumpProjectsVersion()
      await loadDbProjects()
    }
  }

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault()
    setStatusMsg('')
    setErrorMsg('')
    setSaving(true)

    const bio = bioText
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)

    try {
      const res = await api.api.profile.$put(
        {
          json: {
            fullName,
            role,
            location,
            email,
            phone,
            githubUrl,
            linkedinUrl,
            codeforcesUrl,
            bio,
          },
        },
        { headers: { Authorization: `Bearer ${adminToken}` } },
      )

      if (!res.ok) {
        setErrorMsg('Failed to update profile in PostgreSQL.')
        return
      }

      setProfileData({
        fullName,
        role,
        location,
        email,
        phone,
        githubUrl,
        linkedinUrl,
        codeforcesUrl,
        bio,
      })
      setStatusMsg('Profile info updated in PostgreSQL.')
    } catch {
      setErrorMsg('Could not reach the Hono API server.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-[#1a1a1c] text-foreground">
      <nav className="flex sm:w-48 shrink-0 flex-row sm:flex-col border-b sm:border-b-0 sm:border-r border-white/10 bg-[#222225] p-2 gap-1">
        <button
          type="button"
          onClick={() => {
            setTab('projects')
            setStatusMsg('')
            setErrorMsg('')
          }}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
            tab === 'projects' ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
          }`}
        >
          <FolderPlus className="size-4" />
          Upload Project
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('profile')
            setStatusMsg('')
            setErrorMsg('')
          }}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
            tab === 'profile' ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
          }`}
        >
          <UserCog className="size-4" />
          Update Info
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('inbox')
            setStatusMsg('')
            setErrorMsg('')
          }}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
            tab === 'inbox' ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
          }`}
        >
          <Inbox className="size-4" />
          Contact Inbox
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('guestbook')
            setStatusMsg('')
            setErrorMsg('')
          }}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
            tab === 'guestbook' ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
          }`}
        >
          <MessageSquare className="size-4" />
          Guestbook
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('analytics')
            setStatusMsg('')
            setErrorMsg('')
          }}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
            tab === 'analytics' ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
          }`}
        >
          <BarChart3 className="size-4" />
          Analytics
        </button>

        <div className="mt-auto hidden sm:block border-t border-white/10 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetIconPositions}
            className="w-full justify-start gap-2 text-xs text-muted-foreground"
          >
            <RotateCcw className="size-3.5" />
            Reset Icon Layout
          </Button>
        </div>
      </nav>

      <div className="window-scroll flex-1 overflow-y-auto p-5">
        {statusMsg ? (
          <p className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {statusMsg}
          </p>
        ) : null}
        {errorMsg ? (
          <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {errorMsg}
          </p>
        ) : null}

        {tab === 'projects' ? (
          <div className="mx-auto max-w-xl space-y-6">
            <form onSubmit={handleAddProject} className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-4">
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
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Image URL (e.g. /images/projects/Portfolio0.png or https://...)"
                className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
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
                Database Projects ({dbProjects.length})
              </h3>
              {dbProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{proj.title}</div>
                    <div className="text-[11px] text-muted-foreground">{proj.techStack.join(', ')}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteProject(proj.id)}
                    className="rounded p-1.5 text-muted-foreground hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                    title="Delete project"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : tab === 'profile' ? (
          <form onSubmit={handleSaveProfile} className="mx-auto max-w-xl space-y-3 rounded-xl border border-white/10 bg-black/25 p-4">
            <h2 className="text-sm font-semibold text-white">Update Portfolio Profile</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
              <input
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Role"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
              <input
                required
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="GitHub URL"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
              <input
                required
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="LinkedIn URL"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
              <input
                required
                type="url"
                value={codeforcesUrl}
                onChange={(e) => setCodeforcesUrl(e.target.value)}
                placeholder="Codeforces URL"
                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-ub-orange focus:outline-none"
              />
            </div>
            <textarea
              required
              rows={5}
              value={bioText}
              onChange={(e) => setBioText(e.target.value)}
              placeholder="Bio paragraphs (separate with blank lines)"
              className="w-full rounded-lg border border-white/15 bg-black/30 p-3 text-xs text-white focus:border-ub-orange focus:outline-none"
            />
            <Button type="submit" size="sm" disabled={saving}>
              <Save className="size-3.5" />
              {saving ? 'Saving...' : 'Save Info to Database'}
            </Button>
          </form>
        ) : tab === 'inbox' ? (
          <AdminInboxPanel token={adminToken} />
        ) : tab === 'guestbook' ? (
          <AdminGuestbookPanel token={adminToken} />
        ) : (
          <AdminAnalyticsPanel token={adminToken} />
        )}
      </div>
    </div>
  )
}
