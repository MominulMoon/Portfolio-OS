import { desc, eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import { motionPages, profileInfo, projects } from '../db/schema.js'
import { PROFILE, type ProfileConfig, type ProjectItem } from './profile.js'

export interface PortfolioSnapshot {
  profile: ProfileConfig
  projects: ProjectItem[]
  notes: Array<{ title: string; excerpt: string }>
}

/** Strip HTML tags from Motion page content and collapse whitespace. */
export function htmlToExcerpt(html: string, maxLength = 320): string {
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > maxLength ? `${text.slice(0, maxLength).trimEnd()}…` : text
}

function describeSkills(profile: ProfileConfig): string {
  return profile.skillGroups
    .map(
      (group) =>
        `${group.category}: ${group.items.map((s) => `${s.name} (${s.level}%)`).join(', ')}`,
    )
    .join('\n')
}

function describeProjects(list: ProjectItem[]): string {
  if (list.length === 0) return '(none listed)'
  return list
    .map((p, i) => {
      const links = [
        p.repoUrl ? `Repo: ${p.repoUrl}` : '',
        p.liveUrl ? `Live: ${p.liveUrl}` : '',
      ].filter(Boolean)
      return `${i + 1}. ${p.title}${p.date ? ` (${p.date})` : ''} — ${p.summary} [${p.techStack.join(', ')}]${links.length ? ` ${links.join(' | ')}` : ''}`
    })
    .join('\n')
}

/** Pure: turn a snapshot into the system instruction for Moon GPT. */
export function formatPortfolioContext(snapshot: PortfolioSnapshot): string {
  const { profile, projects: projectList, notes } = snapshot
  const education = profile.education
    .map((e) => `- ${e.school}: ${e.degree} (${e.period}) — ${e.badge}`)
    .join('\n')

  return `You are Moon GPT, the personal AI assistant inside ${profile.fullName}'s Ubuntu Desktop Portfolio.
Answer questions about ${profile.fullName} clearly, concisely, and accurately using ONLY the facts below. If asked about something that is not in this data, say you only have the portfolio information and offer to help with projects, skills, education, or contact info. Never invent employers, degrees, awards or links.

Profile:
- Full Name: ${profile.fullName} (goes by ${profile.firstName})
- Role: ${profile.role}
- Location: ${profile.location}
- Email: ${profile.email}
- Phone / WhatsApp: ${profile.phone}
- GitHub: ${profile.githubUrl}
- LinkedIn: ${profile.linkedinUrl}
- Codeforces: ${profile.codeforcesUrl}

Bio:
${profile.bio.map((p) => `- ${p}`).join('\n')}

Highlights:
${profile.stats.map((s) => `- ${s.label}: ${s.value}`).join('\n')}

Education:
${education}

Skills:
${describeSkills(profile)}

Projects:
${describeProjects(projectList)}

${notes.length > 0 ? `Published notes (Motion devlog):\n${notes.map((n) => `- ${n.title}: ${n.excerpt}`).join('\n')}\n` : ''}
Visitor-facing hints: recruiters can download the CV from About ${profile.firstName} → Resume, sign the Guestbook, or use Contact Me. ${profile.firstName} is open to opportunities.`.trim()
}

function toProjectItem(row: typeof projects.$inferSelect, fallback?: ProjectItem): ProjectItem {
  return {
    slug: row.slug,
    title: row.title,
    date: new Date(row.createdAt).getFullYear().toString(),
    summary: row.summary,
    image: row.imageUrl ?? fallback?.image,
    techStack: row.techStack,
    repoUrl: row.repoUrl ?? undefined,
    liveUrl: row.liveUrl ?? undefined,
  }
}

/** Load the live snapshot: PostgreSQL rows overlaid on the bundled PROFILE fallback. */
export async function loadPortfolioSnapshot(): Promise<PortfolioSnapshot> {
  let profile: ProfileConfig = PROFILE
  let projectList: ProjectItem[] = PROFILE.projects
  const notes: PortfolioSnapshot['notes'] = []

  try {
    const [row] = await db.select().from(profileInfo).limit(1)
    if (row) {
      profile = {
        ...PROFILE,
        fullName: row.fullName,
        role: row.role,
        location: row.location,
        email: row.email,
        phone: row.phone,
        githubUrl: row.githubUrl,
        linkedinUrl: row.linkedinUrl,
        codeforcesUrl: row.codeforcesUrl,
        bio: row.bio.length > 0 ? row.bio : PROFILE.bio,
      }
    }

    const rows = await db.select().from(projects)
    if (rows.length > 0) {
      // Same merge order as the About app: database projects first, then local-only ones.
      const fromDb = rows.map((r) =>
        toProjectItem(
          r,
          PROFILE.projects.find((p) => p.slug === r.slug),
        ),
      )
      const localOnly = PROFILE.projects.filter((p) => !rows.some((r) => r.slug === p.slug))
      projectList = [...fromDb, ...localOnly]
    }

    const published = await db
      .select()
      .from(motionPages)
      .where(eq(motionPages.published, true))
      .orderBy(desc(motionPages.updatedAt))
      .limit(10)
    for (const page of published) {
      const excerpt = htmlToExcerpt(page.content)
      if (excerpt) notes.push({ title: page.title, excerpt })
    }
  } catch {
    // Database unreachable: fall back to the bundled profile.
  }

  return { profile, projects: projectList, notes }
}

export async function buildPortfolioContext(): Promise<string> {
  return formatPortfolioContext(await loadPortfolioSnapshot())
}
