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
  phone: string
  avatarUrl: string
  githubUrl: string
  linkedinUrl: string
  codeforcesUrl: string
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
  bio: [
    "I'm MD. Moon, a CSE undergraduate at RUET and a developer with a strong interest in both web development and data-driven technologies. My programming journey began with core languages like C++ and Java, and I continuously expand my skills while sharpening problem-solving through competitive programming.",
    "I specialize in building responsive, user-friendly web applications using modern technologies. Currently, I'm focused on mastering full-stack web development (MERN, React, TypeScript, Hono, PostgreSQL) while also diving into Data Science and Machine Learning with Python.",
    'My goal is to create applications that are functional, scalable, and insightful by combining software engineering with data-driven decision making.',
  ],
  education: [
    {
      period: 'Current (2nd Year)',
      school: 'Rajshahi University of Engineering & Technology (RUET)',
      degree: 'B.Sc. in Computer Science & Engineering (CSE)',
      details: 'CGPA: 3.84 (current). Active in competitive programming, web development, and Data Science.',
    },
    {
      period: 'HSC',
      school: 'Government Azizul Haque College',
      degree: 'Higher Secondary Certificate (HSC)',
      details: 'GPA: 5.00',
    },
    {
      period: 'SSC',
      school: 'Gabtoli Pilot High School',
      degree: 'Secondary School Certificate (SSC)',
      details: 'GPA: 5.00',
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
  projects: [
    {
      slug: 'portfolio-website',
      title: 'Portfolio Website',
      date: '2026',
      summary: 'A personal portfolio website built with React, showcasing projects, skills, and experience.',
      techStack: ['React', 'CSS3', 'HTML5', 'Framer Motion'],
      repoUrl: 'https://github.com/MominulMoon/Portfolio',
      liveUrl: 'https://moonportfolio2715.netlify.app/',
    },
    {
      slug: 'my-movie-list',
      title: 'My Movie List',
      date: '2025',
      summary: "A personal movie list web app to track watched movies and rate them for reference.",
      techStack: ['React', 'Node.js', 'Express.js', 'CSS3'],
      repoUrl: 'https://github.com/MominulMoon/My-Movie-List',
    },
    {
      slug: 'video-handpose-detector',
      title: 'Hand Pose Detector',
      date: '2025',
      summary: 'JavaScript web application that detects and tracks hand poses in live video streams.',
      techStack: ['React', 'TensorFlow.js', 'React Webcam'],
      repoUrl: 'https://github.com/MominulMoon/Video-Handpose-Detector',
    },
    {
      slug: 'cursed-knight',
      title: 'Cursed Knight',
      date: '2025',
      summary: 'A 2D action-adventure game built in Godot Engine during a game jam.',
      techStack: ['Godot Engine', 'GDScript'],
      repoUrl: 'https://github.com/MominulMoon/Gamejam-Project',
    },
    {
      slug: 'space-shooter-game',
      title: 'Space Shooter Game',
      date: '2025',
      summary: 'Arcade space shooter game made in Godot Engine.',
      techStack: ['Godot Engine', 'GDScript'],
      repoUrl: 'https://github.com/MominulMoon/Space-Shooter-Game',
    },
    {
      slug: 'qr-code-generator',
      title: 'QR Code Generator',
      date: '2025',
      summary: 'Node.js utility that generates QR codes instantly from any text or URL.',
      techStack: ['Node.js', 'JavaScript', 'qrcode'],
      repoUrl: 'https://github.com/MominulMoon/QR-Code-Generator',
    },
    {
      slug: 'travel-list',
      title: 'Travel List',
      date: '2025',
      summary: 'Personal packing checklist app built with React to keep track of trip essentials.',
      techStack: ['React'],
      repoUrl: 'https://github.com/MominulMoon/Travel-List',
    },
    {
      slug: 'codeforces-solutions',
      title: 'Codeforces Problem Solutions',
      date: '2025',
      summary: 'Competitive programming solutions to Codeforces problems implemented in C++ and Java.',
      techStack: ['C++', 'Java'],
      repoUrl: 'https://github.com/MominulMoon/Codeforce-Problems-Solutions',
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
