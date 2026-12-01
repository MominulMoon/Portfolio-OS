import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AboutBioSection,
  AboutEducationSection,
  AboutProjectsSection,
  AboutResumeSection,
  AboutSkillsSection,
} from '@/components/apps/AboutSections'
import { PROFILE, type ProjectItem } from '@/config/profile'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

type AboutTab = 'about' | 'education' | 'skills' | 'projects' | 'resume'

const TABS: Array<{ id: AboutTab; label: string; icon: string }> = [
  { id: 'about', label: 'About Me', icon: '/themes/Yaru/status/about.svg' },
  { id: 'education', label: 'Education', icon: '/themes/Yaru/status/education.svg' },
  { id: 'skills', label: 'Skills', icon: '/themes/Yaru/status/skills.svg' },
  { id: 'projects', label: 'Projects', icon: '/themes/Yaru/status/projects.svg' },
  { id: 'resume', label: 'Resume', icon: '/themes/Yaru/status/download.svg' },
]

export function AboutApp() {
  const { projectsVersion, lastLaunch } = useDesktop()
  const [activeTab, setActiveTab] = useState<AboutTab>('about')
  const [dbProjects, setDbProjects] = useState<ProjectItem[]>([])

  // Deep link support: /?app=about&tab=projects opens straight on that tab.
  useEffect(() => {
    const launch = lastLaunch
    if (launch?.id !== 'about') return
    const tab = launch.params.tab
    if (typeof tab === 'string' && TABS.some((t) => t.id === tab)) {
      setActiveTab(tab as AboutTab)
    }
  }, [lastLaunch])

  useEffect(() => {
    let mounted = true
    api.api.projects
      .$get()
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data?.projects?.length) {
          if (mounted) setDbProjects([])
          return
        }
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
    return () => {
      mounted = false
    }
  }, [projectsVersion])

  const projects = [
    ...dbProjects,
    ...PROFILE.projects.filter((p) => !dbProjects.some((d) => d.slug === p.slug)),
  ]

  return (
    <div className="flex h-full w-full flex-col sm:flex-row bg-[#1a1a1c] text-foreground">
      <nav className="flex sm:w-48 shrink-0 flex-row sm:flex-col overflow-x-auto border-b sm:border-b-0 sm:border-r border-white/10 bg-[#222225]/90 p-2 gap-1">
        {TABS.map((tab) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition whitespace-nowrap cursor-pointer ${
                active ? 'text-white' : 'text-foreground/75 hover:bg-white/5 hover:text-white'
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="about-active-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-ub-orange shadow-md"
                />
              ) : null}
              <img src={tab.icon} alt={tab.label} className="relative z-10 size-4" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="window-scroll flex-1 overflow-y-auto p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="h-full"
          >
            {activeTab === 'about' ? <AboutBioSection /> : null}
            {activeTab === 'education' ? <AboutEducationSection /> : null}
            {activeTab === 'skills' ? <AboutSkillsSection /> : null}
            {activeTab === 'projects' ? <AboutProjectsSection projects={projects} /> : null}
            {activeTab === 'resume' ? <AboutResumeSection /> : null}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
