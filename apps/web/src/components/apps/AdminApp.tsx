import { useState, type FormEvent } from 'react'
import {
  BarChart3,
  FolderPlus,
  Gauge,
  Inbox,
  MessageSquare,
  RotateCcw,
  Save,
  UserCog,
} from 'lucide-react'
import {
  AdminAiLimitPanel,
  AdminAnalyticsPanel,
  AdminGuestbookPanel,
  AdminInboxPanel,
} from '@/components/apps/AdminPanels'
import { AdminProjectsPanel } from '@/components/apps/AdminProjectsPanel'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

type AdminTab = 'projects' | 'profile' | 'inbox' | 'guestbook' | 'analytics' | 'ai-limit'

export function AdminApp() {
  const {
    authMode,
    adminToken,
    profile,
    setProfileData,
    bumpProjectsVersion,
    resetIconPositions,
    notify,
  } = useDesktop()

  const [tab, setTab] = useState<AdminTab>('projects')
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [saving, setSaving] = useState(false)

  const [fullName, setFullName] = useState(profile.fullName)
  const [role, setRole] = useState(profile.role)
  const [location, setLocation] = useState(profile.location)
  const [email, setEmail] = useState(profile.email)
  const [phone, setPhone] = useState(profile.phone)
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl)
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl)
  const [codeforcesUrl, setCodeforcesUrl] = useState(profile.codeforcesUrl)
  const [bioText, setBioText] = useState(profile.bio.join('\n\n'))

  if (authMode !== 'admin' || !adminToken) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
        Admin access required. Log in as Admin from the login screen.
      </div>
    )
  }

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault()
    if (!adminToken) return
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
        const message = 'Failed to update profile in PostgreSQL.'
        setErrorMsg(message)
        notify({ title: 'Profile not saved', body: message, sound: 'error' })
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
      const message = 'Profile info updated in PostgreSQL.'
      setStatusMsg(message)
      notify({
        title: 'Profile updated',
        body: message,
        icon: '/themes/Yaru/apps/admin.svg',
        sound: 'success',
      })
    } catch {
      const message = 'Could not reach the Hono API server.'
      setErrorMsg(message)
      notify({ title: 'Profile not saved', body: message, sound: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof FolderPlus }> = [
    { id: 'projects', label: 'Upload Project', icon: FolderPlus },
    { id: 'profile', label: 'Update Info', icon: UserCog },
    { id: 'inbox', label: 'Contact Inbox', icon: Inbox },
    { id: 'guestbook', label: 'Guestbook', icon: MessageSquare },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'ai-limit', label: 'M AI Limit', icon: Gauge },
  ]

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-[#1a1a1c] text-foreground">
      <nav className="flex sm:w-48 shrink-0 flex-row sm:flex-col overflow-x-auto border-b sm:border-b-0 sm:border-r border-white/10 bg-[#222225] p-2 gap-1">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id)
              setStatusMsg('')
              setErrorMsg('')
            }}
            className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
              tab === id ? 'bg-ub-orange text-white' : 'text-foreground/80 hover:bg-white/5'
            }`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}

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
        {tab === 'projects' ? (
          <AdminProjectsPanel token={adminToken} onChanged={bumpProjectsVersion} />
        ) : tab === 'profile' ? (
          <form
            onSubmit={handleSaveProfile}
            className="mx-auto max-w-xl space-y-3 rounded-xl border border-white/10 bg-black/25 p-4"
          >
            <h2 className="text-sm font-semibold text-white">Update Portfolio Profile</h2>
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
        ) : tab === 'ai-limit' ? (
          <AdminAiLimitPanel token={adminToken} />
        ) : (
          <AdminAnalyticsPanel token={adminToken} />
        )}
      </div>
    </div>
  )
}
