/**
 * Canonical portfolio profile.
 *
 * Single source of truth shared by the web app (`@/config/profile` re-exports it)
 * and the API (Moon GPT context, Codeforces/GitHub handles). Values that the
 * admin can edit in Admin Studio are stored in PostgreSQL and overlaid on top
 * of this fallback at runtime.
 */
export interface EducationItem {
  period: string
  school: string
  degree: string
  badge: string
  details: string
}

export interface ProjectItem {
  slug: string
  title: string
  date: string
  summary: string
  image?: string
  techStack: string[]
  repoUrl?: string
  liveUrl?: string
}

export interface SkillGroup {
  category: string
  items: Array<{ name: string; level: number }>
}

export interface ProfileConfig {
  fullName: string
  firstName: string
  username: string
  hostname: string
  role: string
  location: string
  email: string
  phone: string
  avatarUrl: string
  githubUrl: string
  linkedinUrl: string
  codeforcesUrl: string
  vscodeRepoUrl: string
  spotifyEmbedUrl: string
  resumeUrl: string
  stats: Array<{ value: string; label: string }>
  bio: string[]
  education: EducationItem[]
  languagesAndTools: string[]
  frameworksAndLibraries: string[]
  skillGroups: SkillGroup[]
  projects: ProjectItem[]
  wallpapers: Array<{ id: string; label: string; src: string }>
}

export const PROFILE: ProfileConfig = {
  fullName: 'MD Moon Babu',
  firstName: 'Moon',
  username: 'moon',
  hostname: 'ubuntu',
  role: 'CSE Undergraduate at RUET & Full-Stack Developer',
  location: 'Tikapara, Rajshahi, Bangladesh',
  email: 'm.mmoon1527@gmail.com',
  phone: '+880 18427-41365',
  avatarUrl: '/images/profile/Moon.jpeg',
  githubUrl: 'https://github.com/MominulMoon',
  linkedinUrl: 'https://www.linkedin.com/in/md-moon-babu-75b335322/',
  codeforcesUrl: 'https://codeforces.com/profile/Mominul_Moon',
  vscodeRepoUrl: 'https://github1s.com/MominulMoon/Portfolio',
  spotifyEmbedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M',
  resumeUrl: '/files/CV.pdf',
  stats: [
    { value: '15+', label: 'Projects' },
    { value: '3.84', label: 'RUET CGPA' },
    { value: '1+', label: 'Years Coding' },
  ],
  bio: [
    "I'm MD. Moon, a CSE undergraduate at RUET focused on full-stack web development and data-driven software. I started with C++ and Java, and I sharpen problem-solving through competitive programming.",
    'I build responsive, type-safe web apps with React, TypeScript, Node.js, Hono, and PostgreSQL while expanding into Data Science and Machine Learning with Python.',
    'My focus is combining clean interface design with scalable backend architecture.',
  ],
  education: [
    {
      period: 'Current (2nd Year)',
      school: 'Rajshahi University of Engineering & Technology (RUET)',
      degree: 'B.Sc. in Computer Science & Engineering (CSE)',
      badge: 'CGPA 3.84',
      details: 'Active in competitive programming, full-stack web development, and Data Science.',
    },
    {
      period: 'HSC',
      school: 'Government Azizul Haque College',
      degree: 'Higher Secondary Certificate (Science)',
      badge: 'GPA 5.00',
      details: 'Completed Higher Secondary Certificate with perfect GPA.',
    },
    {
      period: 'SSC',
      school: 'Gabtoli Pilot High School',
      degree: 'Secondary School Certificate (Science)',
      badge: 'GPA 5.00',
      details: 'Completed Secondary School Certificate with perfect GPA.',
    },
  ],
  languagesAndTools: [
    'C++',
    'Java',
    'Python',
    'JavaScript',
    'TypeScript',
    'HTML5',
    'CSS3',
    'PostgreSQL',
    'MongoDB',
    'MySQL',
    'Git',
    'VS Code',
    'Figma',
  ],
  frameworksAndLibraries: [
    'React',
    'React Native',
    'Node.js',
    'Express.js',
    'Next.js',
    'Hono',
    'TanStack Router',
    'Tailwind CSS',
    'TensorFlow.js',
    'Godot Engine',
    'Unity',
  ],
  skillGroups: [
    {
      category: 'Frontend Development',
      items: [
        { name: 'HTML5', level: 95 },
        { name: 'CSS3 / Tailwind', level: 90 },
        { name: 'React', level: 90 },
        { name: 'JavaScript / TS', level: 85 },
      ],
    },
    {
      category: 'Backend & Databases',
      items: [
        { name: 'Node.js', level: 85 },
        { name: 'Express.js / Hono', level: 80 },
        { name: 'MongoDB', level: 70 },
        { name: 'PostgreSQL', level: 55 },
      ],
    },
    {
      category: 'Programming Languages',
      items: [
        { name: 'C++', level: 85 },
        { name: 'Python', level: 80 },
        { name: 'Java', level: 60 },
      ],
    },
    {
      category: 'Mobile, Game & Tools',
      items: [
        { name: 'VS Code / Git', level: 90 },
        { name: 'React Native', level: 70 },
        { name: 'Figma / UI Design', level: 75 },
        { name: 'Godot Engine', level: 60 },
      ],
    },
  ],
  projects: [
    {
      slug: 'portfolio-website',
      title: 'Portfolio Website',
      date: '2026',
      image: '/images/projects/Portfolio0.png',
      summary:
        'A personal portfolio website built with React, showcasing projects, skills, and experience.',
      techStack: ['React', 'CSS3', 'HTML5', 'Framer Motion'],
      repoUrl: 'https://github.com/MominulMoon/Portfolio',
      liveUrl: 'https://moonportfolio2715.netlify.app/',
    },
    {
      slug: 'my-movie-list',
      title: 'My Movie List',
      date: '2025',
      image: '/images/projects/MyMovieList.png',
      summary: 'A personal movie list web app to track watched movies and rate them for reference.',
      techStack: ['React', 'Node.js', 'Express.js', 'CSS3'],
      repoUrl: 'https://github.com/MominulMoon/My-Movie-List',
    },
    {
      slug: 'cursed-knight',
      title: 'Cursed Knight',
      date: '2025',
      image: '/images/projects/CursedKnight.jpeg',
      summary: 'A 2D action-adventure game built in Godot Engine during a game jam.',
      techStack: ['Godot Engine', 'GDScript'],
      repoUrl: 'https://github.com/MominulMoon/Gamejam-Project',
    },
    {
      slug: 'space-shooter-game',
      title: 'Space Shooter Game',
      date: '2025',
      image: '/images/projects/SpaceShooter.png',
      summary: 'Arcade space shooter game made in Godot Engine.',
      techStack: ['Godot Engine', 'GDScript'],
      repoUrl: 'https://github.com/MominulMoon/Space-Shooter-Game',
    },
    {
      slug: 'qr-code-generator',
      title: 'QR Code Generator',
      date: '2025',
      image: '/images/projects/QRCode.png',
      summary: 'Node.js utility that generates QR codes instantly from any text or URL.',
      techStack: ['Node.js', 'JavaScript', 'qrcode'],
      repoUrl: 'https://github.com/MominulMoon/QR-Code-Generator',
    },
    {
      slug: 'travel-list',
      title: 'Travel List',
      date: '2025',
      image: '/images/projects/TravelList.png',
      summary: 'Personal packing checklist app built with React to keep track of trip essentials.',
      techStack: ['React'],
      repoUrl: 'https://github.com/MominulMoon/Travel-List',
    },
    {
      slug: 'codeforces-solutions',
      title: 'Codeforces Solutions',
      date: '2025',
      image: '/images/projects/CF.png',
      summary:
        'Competitive programming solutions to Codeforces problems implemented in C++ and Java.',
      techStack: ['C++', 'Java'],
      repoUrl: 'https://github.com/MominulMoon/Codeforce-Problems-Solutions',
    },
    {
      slug: 'video-handpose-detector',
      title: 'Hand Pose Detector',
      date: '2025',
      summary:
        'JavaScript web application that detects and tracks hand poses in live video streams.',
      techStack: ['React', 'TensorFlow.js', 'React Webcam'],
      repoUrl: 'https://github.com/MominulMoon/Video-Handpose-Detector',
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
