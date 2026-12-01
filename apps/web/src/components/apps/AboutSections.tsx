import { motion } from 'framer-motion'
import { Code2, Download, ExternalLink, Github, GraduationCap, Mail, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PROFILE, type ProjectItem } from '@/config/profile'
import { useDesktop } from '@/state/desktop-store'

export function AboutBioSection() {
  const { profile } = useDesktop()
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <img
            src={profile.avatarUrl}
            alt={profile.fullName}
            className="size-36 shrink-0 rounded-full border-2 border-white/15 object-cover shadow-lg"
          />

          <div className="text-center sm:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ub-orange/40 bg-ub-orange/15 px-2.5 py-0.5 text-[11px] font-medium text-orange-200">
              Available for opportunities
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
              {profile.fullName}
            </h1>
            <p className="text-sm font-medium text-ub-orange">{profile.role}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" />
              {profile.location}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
          {profile.stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-center"
            >
              <div className="text-lg font-bold text-white">{stat.value}</div>
              <div className="text-[11px] text-muted-foreground">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm leading-relaxed text-foreground/90">
        {profile.bio.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <a
          href={profile.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-ub-orange/60 hover:bg-white/10"
        >
          <Github className="size-3.5" />
          GitHub
        </a>
        <a
          href={profile.linkedinUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-sky-300 transition hover:border-sky-400/60 hover:bg-white/10"
        >
          <ExternalLink className="size-3.5" />
          LinkedIn
        </a>
        <a
          href={profile.codeforcesUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:border-amber-400/60 hover:bg-white/10"
        >
          <Code2 className="size-3.5" />
          Codeforces
        </a>
        <a
          href={`mailto:${profile.email}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-400/60 hover:bg-white/10"
        >
          <Mail className="size-3.5" />
          {profile.email}
        </a>
      </div>
    </div>
  )
}

export function AboutEducationSection() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">Education</h2>
        <p className="text-xs text-muted-foreground">Academic background and milestones</p>
      </div>

      <div className="relative space-y-4 border-l-2 border-white/10 pl-5">
        {PROFILE.education.map((item, idx) => (
          <motion.div
            key={item.school}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.06, type: 'spring', stiffness: 320, damping: 26 }}
            className="relative rounded-xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-ub-orange/40"
          >
            <span className="absolute -left-[27px] top-5 flex size-4 items-center justify-center rounded-full border-2 border-ub-orange bg-[#1e1e1e]">
              <span className="size-1.5 rounded-full bg-ub-orange" />
            </span>

            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="size-4 text-ub-orange shrink-0" />
                <h3 className="font-semibold text-sm text-white">{item.school}</h3>
              </div>
              <span className="rounded-full bg-ub-orange/15 px-2.5 py-0.5 text-[11px] font-semibold text-orange-200">
                {item.badge}
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-foreground/90">{item.degree}</span>
              <span className="text-muted-foreground">{item.period}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.details}</p>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export function AboutSkillsSection() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">Skills &amp; Stack</h2>
        <p className="text-xs text-muted-foreground">Core languages, frameworks, and tools</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {PROFILE.skillGroups.map((group) => (
          <div
            key={group.category}
            className="rounded-xl border border-white/10 bg-white/[0.04] p-4 space-y-3"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ub-orange">
              {group.category}
            </h3>
            <div className="space-y-2.5">
              {group.items.map((skill) => (
                <div key={skill.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground/90">{skill.name}</span>
                    <span className="text-[11px] text-muted-foreground">{skill.level}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${skill.level}%` }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-ub-orange to-amber-400"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function AboutProjectsSection({ projects }: { projects: ProjectItem[] }) {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Featured Projects</h2>
          <p className="text-xs text-muted-foreground">
            {projects.length} projects built and shipped
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {projects.map((project, idx) => (
          <motion.article
            key={project.slug}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04, type: 'spring', stiffness: 320, damping: 26 }}
            className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] transition hover:border-ub-orange/50 hover:bg-white/[0.06]"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-ub-aubergine-dark via-ub-aubergine-mid to-ub-grey">
              {project.image ? (
                <img
                  src={project.image}
                  alt={project.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-4 text-center">
                  <span className="font-mono text-sm font-semibold text-white/85">
                    {project.title}
                  </span>
                </div>
              )}
              <span className="absolute top-2 right-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">
                {project.date}
              </span>
            </div>

            <div className="flex flex-1 flex-col p-4">
              <h3 className="font-semibold text-sm text-white">{project.title}</h3>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted-foreground">
                {project.summary}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {project.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-md border border-white/10 bg-black/30 px-2 py-0.5 text-[10px] text-foreground/85"
                  >
                    {tech}
                  </span>
                ))}
              </div>

              <div className="mt-3.5 flex items-center gap-3 border-t border-white/10 pt-3 text-xs">
                {project.repoUrl ? (
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-ub-orange hover:underline"
                  >
                    <Github className="size-3.5" />
                    GitHub
                  </a>
                ) : null}
                {project.liveUrl ? (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-sky-400 hover:underline"
                  >
                    <ExternalLink className="size-3.5" />
                    Live Demo
                  </a>
                ) : null}
              </div>
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  )
}

export function AboutResumeSection() {
  const { profile, notify } = useDesktop()
  const announceDownload = () =>
    notify({
      title: 'Downloading CV',
      body: 'MD-Moon-Babu-CV.pdf — check your browser downloads.',
      icon: '/themes/Yaru/status/download.svg',
    })
  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Resume / CV</h2>
          <p className="text-xs text-muted-foreground">{profile.fullName}</p>
        </div>
        {profile.resumeUrl ? (
          <Button asChild size="sm">
            <a href={profile.resumeUrl} download="MD-Moon-Babu-CV.pdf" onClick={announceDownload}>
              <Download className="size-3.5" />
              Download CV
            </a>
          </Button>
        ) : null}
      </div>

      {profile.resumeUrl ? (
        <iframe
          src={profile.resumeUrl}
          title="Resume"
          className="min-h-[420px] flex-1 w-full rounded-xl border border-white/15 bg-white"
        />
      ) : (
        <div className="rounded-xl border border-dashed border-white/20 bg-black/25 p-6 text-sm text-muted-foreground">
          Add your PDF to <code className="text-foreground">apps/web/public/files/CV.pdf</code>.
        </div>
      )}
    </div>
  )
}
