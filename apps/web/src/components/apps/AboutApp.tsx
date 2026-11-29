import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { PROFILE, type ProjectItem } from '@/config/profile'
import { api } from '@/lib/api'

type AboutTab = 'about' | 'education' | 'skills' | 'projects' | 'resume'

const TABS: Array<{ id: AboutTab; label: string; icon: string }> = [
  { id: 'about', label: 'About Me', icon: '/themes/Yaru/status/about.svg' },
  { id: 'education', label: 'Education', icon: '/themes/Yaru/status/education.svg' },
  { id: 'skills', label: 'Skills', icon: '/themes/Yaru/status/skills.svg' },
  { id: 'projects', label: 'Projects', icon: '/themes/Yaru/status/projects.svg' },
  { id: 'resume', label: 'Resume', icon: '/themes/Yaru/status/download.svg' },
]

export function AboutApp() {
  const [activeTab, setActiveTab] = useState<AboutTab>('about')
  const [dbProjects, setDbProjects] = useState<ProjectItem[]>([])

  useEffect(() => {
    let mounted = true
    api.api.projects
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data?.projects?.length) return
        setDbProjects(
          data.projects.map((item) => ({
            slug: item.slug,
            title: item.title,
            date: new Date(item.createdAt).getFullYear().toString(),
            summary: item.summary,
            techStack: item.techStack,
            repoUrl: item.repoUrl ?? undefined,
            liveUrl: item.liveUrl ?? undefined,
          })),
        )
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  const projects = dbProjects.length > 0 ? dbProjects : PROFILE.projects

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-ub-cool-grey text-foreground">
      <nav className="flex sm:w-48 shrink-0 flex-row sm:flex-col overflow-x-auto border-b sm:border-b-0 sm:border-r border-black/50 bg-[#252525] p-1.5 gap-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2.5 rounded px-3 py-2 text-xs font-medium transition whitespace-nowrap cursor-pointer ${
              activeTab === tab.id ? 'bg-ub-orange text-white' : 'text-foreground/85 hover:bg-white/10'
            }`}
          >
            <img src={tab.icon} alt={tab.label} className="size-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      <div className="window-scroll flex-1 overflow-y-auto p-6">
        {activeTab === 'about' ? (
          <div className="mx-auto max-w-xl space-y-4">
            <div className="text-center">
              <img
                src={PROFILE.avatarUrl}
                alt={PROFILE.fullName}
                className="mx-auto size-24 rounded-full border-2 border-ub-orange/70 object-cover shadow-md"
              />
              <h1 className="mt-3 text-2xl font-bold">{PROFILE.fullName}</h1>
              <p className="text-sm text-ub-orange font-medium">{PROFILE.role}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{PROFILE.location}</p>
              <div className="mt-3 flex items-center justify-center gap-4 text-xs">
                <a
                  href={PROFILE.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ub-orange hover:underline"
                >
                  GitHub
                </a>
                <a
                  href={PROFILE.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 hover:underline"
                >
                  LinkedIn
                </a>
                <a
                  href={PROFILE.codeforcesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-amber-300 hover:underline"
                >
                  Codeforces
                </a>
              </div>
            </div>
            <div className="space-y-3 pt-2 text-sm leading-relaxed text-foreground/90">
              {PROFILE.bio.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === 'education' ? (
          <div className="mx-auto max-w-xl space-y-4">
            <h2 className="text-xl font-bold">Education</h2>
            {PROFILE.education.map((item) => (
              <div key={item.school} className="rounded-lg border border-white/10 bg-black/25 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-base">{item.school}</h3>
                  <span className="text-xs text-muted-foreground">{item.period}</span>
                </div>
                <p className="text-sm text-ub-orange mt-1">{item.degree}</p>
                <p className="text-xs text-foreground/80 mt-2">{item.details}</p>
              </div>
            ))}
          </div>
        ) : null}

        {activeTab === 'skills' ? (
          <div className="mx-auto max-w-xl space-y-6">
            <h2 className="text-xl font-bold">Technical Skills</h2>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                Languages &amp; Tools
              </h3>
              <div className="flex flex-wrap gap-2">
                {PROFILE.languagesAndTools.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-white/15 bg-black/30 px-2.5 py-1 text-xs"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                Frameworks &amp; Libraries
              </h3>
              <div className="flex flex-wrap gap-2">
                {PROFILE.frameworksAndLibraries.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-ub-orange/40 bg-ub-orange/15 px-2.5 py-1 text-xs text-orange-100"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === 'projects' ? (
          <div className="mx-auto max-w-xl space-y-4">
            <h2 className="text-xl font-bold">Projects</h2>
            {projects.map((project) => (
              <div
                key={project.slug}
                className="rounded-lg border border-white/10 bg-black/25 p-4 transition hover:border-ub-orange/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{project.title}</h3>
                  <span className="text-xs text-muted-foreground">{project.date}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-foreground/85">{project.summary}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {project.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    {project.repoUrl ? (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-ub-orange hover:underline"
                      >
                        Code <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                    {project.liveUrl ? (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                      >
                        Live <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {activeTab === 'resume' ? (
          <div className="mx-auto max-w-xl space-y-4">
            <h2 className="text-xl font-bold">Resume</h2>
            {PROFILE.resumeUrl ? (
              <iframe src={PROFILE.resumeUrl} title="Resume" className="h-[420px] w-full rounded bg-white" />
            ) : (
              <div className="rounded-lg border border-dashed border-white/20 bg-black/25 p-6 text-sm text-muted-foreground">
                Drop your PDF into <code className="text-foreground">apps/web/public/files/resume.pdf</code>{' '}
                and set <code className="text-foreground">resumeUrl: '/files/resume.pdf'</code> in{' '}
                <code className="text-foreground">apps/web/src/config/profile.ts</code>.
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
