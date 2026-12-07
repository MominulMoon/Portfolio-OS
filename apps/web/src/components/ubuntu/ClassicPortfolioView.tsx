import { useEffect, useState, type FormEvent } from 'react'
import {
  Briefcase,
  Code2,
  Download,
  ExternalLink,
  Github,
  GraduationCap,
  Mail,
  MapPin,
  Monitor,
  Phone,
  Send,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PROFILE, type ProjectItem } from '@/config/profile'
import { COLOR_THEMES } from '@/config/themes'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

interface StatsData {
  codeforces: {
    handle: string
    rating: number
    maxRating: number
    rank: string
    solvedCount: number
    contests: number
  } | null
  github: {
    handle: string
    publicRepos: number
    followers: number
    stars: number
  } | null
}

export function ClassicPortfolioView() {
  const { authMode, profile, projectsVersion, themeId, setViewMode, loginAsGuest, openApp } =
    useDesktop()

  const [dbProjects, setDbProjects] = useState<ProjectItem[]>([])
  const [stats, setStats] = useState<StatsData | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sentMsg, setSentMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const activeTheme = COLOR_THEMES.find((t) => t.id === themeId) ?? COLOR_THEMES[0]
  const chartHex = activeTheme.accent.replace('#', '')

  useEffect(() => {
    let mounted = true
    api.api.projects
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data?.projects?.length) return
        setDbProjects(
          data.projects.map((item) => {
            const localMatch = PROFILE.projects.find((p) => p.slug === item.slug)
            return {
              slug: item.slug,
              title: item.title,
              date: new Date(item.createdAt).getFullYear().toString(),
              summary: item.summary,
              image: item.imageUrl ?? localMatch?.image,
              techStack: item.techStack,
              repoUrl: item.repoUrl ?? undefined,
              liveUrl: item.liveUrl ?? undefined,
            }
          }),
        )
      })
      .catch(() => {})

    api.api.stats
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && data) setStats(data)
      })
      .catch(() => {})

    return () => {
      mounted = false
    }
  }, [projectsVersion])

  const projects = [
    ...dbProjects,
    ...PROFILE.projects.filter((p) => !dbProjects.some((d) => d.slug === p.slug)),
  ]

  function switchToDesktop(appId?: string) {
    setViewMode('desktop')
    if (authMode === 'unauthenticated') {
      loginAsGuest()
    }
    if (appId) {
      window.setTimeout(() => openApp(appId), 80)
    }
  }

  async function handleContactSubmit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setSentMsg('')
    setErrorMsg('')
    try {
      const res = await api.api.contact.$post({
        json: { name, email, subject, message },
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        setErrorMsg(body?.error ?? 'Could not send your message. Please try emailing directly.')
        return
      }
      setSentMsg('Message sent! Moon will get back to you soon.')
      setName('')
      setEmail('')
      setSubject('')
      setMessage('')
    } catch {
      setErrorMsg('Could not reach the API server. You can email directly instead.')
    } finally {
      setSending(false)
    }
  }

  const githubHandle =
    stats?.github?.handle ?? profile.githubUrl.split('/').filter(Boolean).pop() ?? ''

  return (
    <div className="window-scroll h-full w-full overflow-y-auto bg-[#111114] text-foreground">
      {/* Sticky header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#111114]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src={profile.avatarUrl}
              alt={profile.fullName}
              className="size-8 rounded-full border border-white/15 object-cover"
            />
            <div>
              <div className="text-sm font-semibold leading-tight text-white">
                {profile.fullName}
              </div>
              <div className="text-[11px] text-muted-foreground">Recruiter / Classic View</div>
            </div>
          </div>

          <nav className="hidden items-center gap-5 text-xs text-foreground/75 md:flex">
            <a href="#classic-projects" className="transition hover:text-white">
              Projects
            </a>
            <a href="#classic-skills" className="transition hover:text-white">
              Skills
            </a>
            <a href="#classic-education" className="transition hover:text-white">
              Education
            </a>
            <a href="#classic-stats" className="transition hover:text-white">
              Stats
            </a>
            <a href="#classic-contact" className="transition hover:text-white">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={profile.resumeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/10"
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">Resume</span>
            </a>
            <Button
              type="button"
              size="sm"
              onClick={() => switchToDesktop()}
              className="h-8 gap-1.5 text-xs"
            >
              <Monitor className="size-3.5" />
              <span>Ubuntu Desktop</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-14 px-4 py-10 sm:px-6">
        {/* Hero */}
        <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <img
              src={profile.avatarUrl}
              alt={profile.fullName}
              className="size-24 shrink-0 rounded-2xl border border-white/15 object-cover shadow-xl sm:size-28"
            />
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-ub-orange/40 bg-ub-orange/15 px-2.5 py-0.5 text-[11px] font-medium text-orange-200">
                <Briefcase className="size-3" />
                Open to software engineering roles &amp; collaborations
              </div>
              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {profile.fullName}
              </h1>
              <p className="mt-1 text-sm font-medium text-ub-orange">{profile.role}</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="size-3.5" />
                {profile.location}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 text-sm leading-relaxed text-foreground/85">
            {profile.bio.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {profile.stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-white/10 bg-black/30 px-4 py-3"
              >
                <div className="text-xl font-bold text-white">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <a
              href={profile.resumeUrl}
              download
              className="inline-flex items-center gap-1.5 rounded-lg bg-ub-orange px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-ub-orange/90"
            >
              <Download className="size-3.5" />
              Download CV (PDF)
            </a>
            <button
              type="button"
              onClick={() => switchToDesktop('moon-gpt')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ub-orange/45 bg-ub-orange/10 px-3.5 py-2 text-xs font-medium text-orange-200 transition hover:bg-ub-orange/20 cursor-pointer"
            >
              <Sparkles className="size-3.5" />
              Ask M (AI Assistant)
            </button>
            <a
              href={profile.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-foreground transition hover:bg-white/10"
            >
              <Github className="size-3.5" />
              GitHub
            </a>
            <a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-sky-300 transition hover:bg-white/10"
            >
              <ExternalLink className="size-3.5" />
              LinkedIn
            </a>
            <a
              href={profile.codeforcesUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-amber-300 transition hover:bg-white/10"
            >
              <Code2 className="size-3.5" />
              Codeforces
            </a>
          </div>
        </section>

        {/* Projects */}
        <section id="classic-projects" className="scroll-mt-20 space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Projects</h2>
              <p className="text-xs text-muted-foreground">
                Live synced from the portfolio database ({projects.length} projects)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {projects.map((proj) => (
              <article
                key={proj.slug}
                className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition hover:border-white/20"
              >
                {proj.image ? (
                  <div className="h-40 w-full overflow-hidden border-b border-white/10 bg-black/40">
                    <img
                      src={proj.image}
                      alt={proj.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">{proj.title}</h3>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {proj.date}
                    </span>
                  </div>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-foreground/80">
                    {proj.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {proj.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-foreground/85"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-3 text-xs">
                    {proj.repoUrl ? (
                      <a
                        href={proj.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-foreground/80 transition hover:text-white"
                      >
                        <Github className="size-3.5" />
                        Source
                      </a>
                    ) : null}
                    {proj.liveUrl ? (
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-ub-orange transition hover:underline"
                      >
                        <ExternalLink className="size-3.5" />
                        Live Demo
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Skills + Education */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <section id="classic-skills" className="scroll-mt-20 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white">Technical Skills</h2>
              <p className="text-xs text-muted-foreground">Languages, frameworks, and tools</p>
            </div>
            <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              {profile.skillGroups.map((group) => (
                <div key={group.category} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ub-orange">
                    {group.category}
                  </h3>
                  <div className="space-y-2">
                    {group.items.map((skill) => (
                      <div key={skill.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-foreground/90">{skill.name}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {skill.level}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-ub-orange"
                            style={{ width: `${skill.level}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section id="classic-education" className="scroll-mt-20 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white">Education</h2>
              <p className="text-xs text-muted-foreground">Academic background and milestones</p>
            </div>
            <div className="space-y-3">
              {profile.education.map((edu) => (
                <div
                  key={edu.school}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl border border-ub-orange/35 bg-ub-orange/15 p-2 text-ub-orange">
                      <GraduationCap className="size-4" />
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">{edu.school}</h3>
                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-ub-orange">
                          {edu.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-foreground/85">{edu.degree}</p>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {edu.period}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Live Stats */}
        <section id="classic-stats" className="scroll-mt-20 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-white">Competitive &amp; GitHub Activity</h2>
            <p className="text-xs text-muted-foreground">Live metrics fetched through Hono API</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="text-[11px] text-muted-foreground">Codeforces Rating</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">
                {stats?.codeforces?.rating ?? '—'}
              </div>
              <div className="text-[11px] capitalize text-ub-orange">
                {stats?.codeforces ? `Max ${stats.codeforces.maxRating}` : 'Loading...'}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="text-[11px] text-muted-foreground">Problems Solved</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">
                {stats?.codeforces?.solvedCount ?? '—'}
              </div>
              <div className="text-[11px] text-ub-orange">
                {stats?.codeforces ? `${stats.codeforces.contests} contests` : 'Codeforces'}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="text-[11px] text-muted-foreground">GitHub Repos</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">
                {stats?.github?.publicRepos ?? '—'}
              </div>
              <div className="text-[11px] text-ub-orange">Public repositories</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="text-[11px] text-muted-foreground">GitHub Stars</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">
                {stats?.github?.stars ?? '—'}
              </div>
              <div className="text-[11px] text-ub-orange">
                {stats?.github ? `${stats.github.followers} followers` : 'GitHub'}
              </div>
            </div>
          </div>

          {githubHandle ? (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/35 p-4">
              <img
                src={`https://ghchart.rshah.org/${chartHex}/${encodeURIComponent(githubHandle)}`}
                alt="GitHub contribution chart"
                className="mx-auto min-w-[520px] w-full"
              />
            </div>
          ) : null}
        </section>

        {/* Contact */}
        <section id="classic-contact" className="scroll-mt-20 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-white">Contact</h2>
            <p className="text-xs text-muted-foreground">
              Send a message directly to the Admin Inbox or reach out via email
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-5">
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-xs md:col-span-2">
              <a
                href={`mailto:${profile.email}`}
                className="flex items-center gap-2.5 text-foreground/90 hover:text-ub-orange"
              >
                <Mail className="size-4 text-ub-orange" />
                <span>{profile.email}</span>
              </a>
              <a
                href={`tel:${profile.phone.replace(/\s+/g, '')}`}
                className="flex items-center gap-2.5 text-foreground/90 hover:text-ub-orange"
              >
                <Phone className="size-4 text-ub-orange" />
                <span>{profile.phone}</span>
              </a>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <MapPin className="size-4 text-ub-orange" />
                <span>{profile.location}</span>
              </div>
              <div className="pt-3 border-t border-white/10">
                <p className="text-[11px] text-muted-foreground">
                  Want the full interactive OS experience with Terminal, Files, VS Code, Kart
                  Royale, and M AI?
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => switchToDesktop()}
                  className="mt-2.5 w-full gap-1.5 text-xs"
                >
                  <Monitor className="size-3.5" />
                  Launch Ubuntu Desktop
                </Button>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:col-span-3"
            >
              {sentMsg ? (
                <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                  {sentMsg}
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
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                  className="rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-muted-foreground focus:border-ub-orange focus:outline-none"
                />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your Email"
                  className="rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-muted-foreground focus:border-ub-orange focus:outline-none"
                />
              </div>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-muted-foreground focus:border-ub-orange focus:outline-none"
              />
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message..."
                className="w-full rounded-lg border border-white/15 bg-black/35 p-3 text-xs text-white placeholder:text-muted-foreground focus:border-ub-orange focus:outline-none"
              />
              <Button type="submit" size="sm" disabled={sending} className="gap-1.5 text-xs">
                <Send className="size-3.5" />
                {sending ? 'Sending...' : 'Send Message'}
              </Button>
            </form>
          </div>
        </section>
      </main>
    </div>
  )
}
