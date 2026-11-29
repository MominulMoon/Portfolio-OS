export interface EducationItem {
  period: string
  school: string
  degree: string
  details: string
}

export interface ProjectItem {
  slug: string
  title: string
  date: string
  summary: string
  techStack: string[]
  repoUrl?: string
  liveUrl?: string
}

export interface ProfileConfig {
  fullName: string
  firstName: string
  username: string
  hostname: string
  role: string
  location: string
  email: string
  githubUrl: string
  linkedinUrl: string
  vscodeRepoUrl: string
  spotifyEmbedUrl: string
  resumeUrl: string
  bio: string[]
  education: EducationItem[]
  languagesAndTools: string[]
  frameworksAndLibraries: string[]
  projects: ProjectItem[]
  wallpapers: Array<{ id: string; label: string; src: string }>
}

export const PROFILE: ProfileConfig = {
  fullName: 'Your Name',
  firstName: 'Your',
  username: 'you',
  hostname: 'ubuntu',
  role: 'Full-Stack Developer',
  location: 'Your City, Country',
  email: 'you@example.com',
  githubUrl: 'https://github.com/your-username',
  linkedinUrl: 'https://linkedin.com/in/your-username',
  vscodeRepoUrl: 'https://github1s.com/your-username/your-portfolio-repo',
  spotifyEmbedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M',
  resumeUrl: '',
  bio: [
    'Hi, I am Your Name, a full-stack developer building fast web applications with React, TypeScript, Hono, and PostgreSQL.',
    'I enjoy designing clean interfaces, type-safe APIs, and interactive developer tools.',
    'Update apps/web/src/config/profile.ts with your own bio, projects, education, and links.',
  ],
  education: [
    {
      period: '2021 - 2025',
      school: 'Your University',
      degree: 'B.S. in Computer Science',
      details: 'Focused on web systems, databases, and software engineering.',
    },
  ],
  languagesAndTools: [
    'TypeScript',
    'JavaScript',
    'SQL',
    'HTML5',
    'CSS3',
    'PostgreSQL',
    'Git',
    'Linux',
  ],
  frameworksAndLibraries: [
    'React 19',
    'TanStack Router',
    'Tailwind CSS',
    'shadcn/ui',
    'Hono',
    'Drizzle ORM',
    'Node.js',
    'Vite',
  ],
  projects: [
    {
      slug: 'ubuntu-desktop-portfolio',
      title: 'Ubuntu Desktop Portfolio',
      date: '2026',
      summary: 'Interactive Ubuntu GNOME desktop portfolio built with React, TanStack Router, Tailwind CSS, shadcn/ui, Hono, and PostgreSQL.',
      techStack: ['React', 'TanStack Router', 'Tailwind CSS', 'Hono', 'PostgreSQL'],
      repoUrl: 'https://github.com/your-username/desktop-portfolio',
    },
    {
      slug: 'sample-api-project',
      title: 'Sample Full-Stack App',
      date: '2025',
      summary: 'Replace this entry in apps/web/src/config/profile.ts or insert rows into the PostgreSQL projects table.',
      techStack: ['TypeScript', 'Hono', 'Drizzle', 'PostgreSQL'],
      repoUrl: 'https://github.com/your-username/sample-app',
    },
  ],
  wallpapers: [
    { id: 'wall-1', label: 'Focal Fossa', src: '/images/wallpapers/wall-1.webp' },
    { id: 'wall-2', label: 'Ubuntu Default', src: '/images/wallpapers/wall-2.webp' },
    { id: 'wall-3', label: 'Mountain Ridge', src: '/images/wallpapers/wall-3.webp' },
    { id: 'wall-4', label: 'Night Sky', src: '/images/wallpapers/wall-4.webp' },
    { id: 'wall-5', label: 'Abstract Waves', src: '/images/wallpapers/wall-5.webp' },
    { id: 'wall-6', label: 'Geometric', src: '/images/wallpapers/wall-6.webp' },
    { id: 'wall-7', label: 'Warm Sunset', src: '/images/wallpapers/wall-7.webp' },
    { id: 'wall-8', label: 'Dark Minimal', src: '/images/wallpapers/wall-8.webp' },
  ],
}
