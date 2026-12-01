import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import { PROFILE, type ProjectItem } from '../../api/src/lib/profile'

/**
 * SEO for a desktop-style SPA whose real content lives behind JavaScript:
 * - injects JSON-LD (Person), canonical and absolute Open Graph URLs into index.html
 * - writes robots.txt + sitemap.xml
 * - renders static, crawlable /about/ and /projects/ pages from the same PROFILE
 */

const OG_IMAGE = '/images/og.png'
const AVATAR = '/images/profile/Moon.jpeg'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function normalizeSiteUrl(raw: string | undefined): string {
  if (!raw) return ''
  const trimmed = raw.trim().replace(/\/+$/, '')
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

function personJsonLd(siteUrl: string): Record<string, unknown> {
  const abs = (p: string) => (siteUrl ? `${siteUrl}${p}` : p)
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: PROFILE.fullName,
    alternateName: PROFILE.firstName,
    url: siteUrl || undefined,
    image: abs(AVATAR),
    jobTitle: PROFILE.role,
    email: `mailto:${PROFILE.email}`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: PROFILE.location,
      addressCountry: 'BD',
    },
    sameAs: [PROFILE.githubUrl, PROFILE.linkedinUrl, PROFILE.codeforcesUrl].filter(Boolean),
    alumniOf: PROFILE.education
      .slice(0, 1)
      .map((e) => ({ '@type': 'CollegeOrUniversity', name: e.school })),
    knowsAbout: PROFILE.skillGroups.flatMap((g) => g.items.map((s) => s.name)),
    description: PROFILE.bio.join(' '),
  }
}

function projectsJsonLd(siteUrl: string, projects: ProjectItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Projects by ${PROFILE.fullName}`,
    itemListElement: projects.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'CreativeWork',
        name: p.title,
        description: p.summary,
        dateCreated: p.date,
        url: p.liveUrl ?? p.repoUrl ?? undefined,
        image: p.image ? (siteUrl ? `${siteUrl}${p.image}` : p.image) : undefined,
        keywords: p.techStack.join(', '),
        author: { '@type': 'Person', name: PROFILE.fullName, url: siteUrl || undefined },
      },
    })),
  }
}

const PAGE_CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#1d1d1d;color:#f6f6f5;font-family:Ubuntu,system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:#ff9b78;text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:880px;margin:0 auto;padding:48px 24px 80px}
header.hero{display:flex;gap:24px;align-items:center;flex-wrap:wrap;border-bottom:1px solid rgba(255,255,255,.12);padding-bottom:28px;margin-bottom:36px}
header.hero img{width:112px;height:112px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.2)}
h1{font-size:2.1rem;margin:0 0 4px;line-height:1.2}
.role{color:#ff8a5c;margin:0 0 8px;font-weight:500}
.meta{color:#aea79f;font-size:.95rem;margin:0}
.cta{display:inline-block;margin-top:14px;background:#e95420;color:#fff;padding:10px 18px;border-radius:999px;font-weight:500}
.cta:hover{text-decoration:none;background:#ff6a35}
h2{font-size:1.35rem;margin:40px 0 14px;border-left:4px solid #e95420;padding-left:12px}
.card{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:18px 20px;margin:0 0 14px}
.card h3{margin:0 0 4px;font-size:1.05rem}
.card p{margin:6px 0 0;color:#d6d6d3}
.sub{color:#aea79f;font-size:.9rem}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-top:8px}
.stat{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:14px;text-align:center}
.stat b{display:block;font-size:1.4rem}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.chip{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:2px 10px;font-size:.85rem}
.links{display:flex;flex-wrap:wrap;gap:12px;margin-top:12px}
.links a{border:1px solid rgba(255,255,255,.15);border-radius:10px;padding:8px 14px;font-size:.9rem}
.project img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin-bottom:12px;display:block;background:#2c001e}
footer{margin-top:56px;border-top:1px solid rgba(255,255,255,.12);padding-top:18px;color:#aea79f;font-size:.9rem}
nav.top{font-size:.9rem;margin-bottom:20px}
`

function pageHtml(input: {
  title: string
  description: string
  path: string
  siteUrl: string
  body: string
  jsonLd: Record<string, unknown>
}): string {
  const { title, description, path, siteUrl, body, jsonLd } = input
  const canonical = siteUrl ? `<link rel="canonical" href="${siteUrl}${path}" />` : ''
  const ogUrl = siteUrl ? `<meta property="og:url" content="${siteUrl}${path}" />` : ''
  const ogImage = siteUrl ? `${siteUrl}${OG_IMAGE}` : OG_IMAGE
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}" />
<meta name="robots" content="index,follow" />
${canonical}${ogUrl}
<meta property="og:type" content="website" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:image" content="${ogImage}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" type="image/svg+xml" href="/themes/Yaru/status/cof_orange_hex.svg" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@300;400;500;700&display=swap" rel="stylesheet" />
<style>${PAGE_CSS}</style>
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
</head>
<body>
<div class="wrap">
<nav class="top"><a href="/">Interactive desktop</a> &middot; <a href="/about/">About</a> &middot; <a href="/projects/">Projects</a> &middot; <a href="/files/CV.pdf">CV (PDF)</a></nav>
${body}
<footer>${escapeHtml(PROFILE.fullName)} &mdash; this page is a search-engine-friendly summary. <a href="/">Open the interactive Ubuntu desktop portfolio</a> for the full experience.</footer>
</div>
</body>
</html>`
}

function aboutBody(): string {
  const links = [
    ['GitHub', PROFILE.githubUrl],
    ['LinkedIn', PROFILE.linkedinUrl],
    ['Codeforces', PROFILE.codeforcesUrl],
    [`Email (${PROFILE.email})`, `mailto:${PROFILE.email}`],
    ['Download CV (PDF)', PROFILE.resumeUrl],
  ]
    .filter(([, href]) => Boolean(href))
    .map(
      ([label, href]) =>
        `<a href="${escapeHtml(href ?? '')}" rel="noopener">${escapeHtml(label ?? '')}</a>`,
    )
    .join('')

  return `
<header class="hero">
  <img src="${AVATAR}" alt="${escapeHtml(PROFILE.fullName)}" />
  <div>
    <h1>${escapeHtml(PROFILE.fullName)}</h1>
    <p class="role">${escapeHtml(PROFILE.role)}</p>
    <p class="meta">${escapeHtml(PROFILE.location)}</p>
    <a class="cta" href="/?app=about">Launch the interactive desktop</a>
  </div>
</header>
<h2>About</h2>
${PROFILE.bio.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
<div class="stats">${PROFILE.stats.map((s) => `<div class="stat"><b>${escapeHtml(s.value)}</b>${escapeHtml(s.label)}</div>`).join('')}</div>
<h2>Education</h2>
${PROFILE.education
  .map(
    (e) =>
      `<div class="card"><h3>${escapeHtml(e.school)}</h3><div class="sub">${escapeHtml(e.degree)} &middot; ${escapeHtml(e.period)} &middot; ${escapeHtml(e.badge)}</div><p>${escapeHtml(e.details)}</p></div>`,
  )
  .join('\n')}
<h2>Skills</h2>
${PROFILE.skillGroups
  .map(
    (g) =>
      `<div class="card"><h3>${escapeHtml(g.category)}</h3><div class="chips">${g.items.map((s) => `<span class="chip">${escapeHtml(s.name)}</span>`).join('')}</div></div>`,
  )
  .join('\n')}
<h2>Contact &amp; links</h2>
<div class="links">${links}</div>
<h2>Projects</h2>
<ul>
${PROFILE.projects
  .map(
    (p) =>
      `<li><a href="/projects/#${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a> — ${escapeHtml(p.summary)}</li>`,
  )
  .join('\n')}
</ul>
<p>See the <a href="/projects/">projects page</a> for screenshots, tech stacks and source links.</p>`
}

function projectsBody(): string {
  return `
<header class="hero">
  <div>
    <h1>Projects by ${escapeHtml(PROFILE.fullName)}</h1>
    <p class="role">${escapeHtml(PROFILE.role)}</p>
    <a class="cta" href="/?app=about&amp;tab=projects">Launch the interactive desktop</a>
  </div>
</header>
${PROFILE.projects
  .map((p) => {
    const links = [
      p.repoUrl ? `<a href="${escapeHtml(p.repoUrl)}" rel="noopener">Source code</a>` : '',
      p.liveUrl ? `<a href="${escapeHtml(p.liveUrl)}" rel="noopener">Live demo</a>` : '',
    ]
      .filter(Boolean)
      .join(' &middot; ')
    return `<article class="card project" id="${escapeHtml(p.slug)}">
  ${p.image ? `<img src="${p.image}" alt="${escapeHtml(p.title)} screenshot" loading="lazy" />` : ''}
  <h3>${escapeHtml(p.title)} <span class="sub">(${escapeHtml(p.date)})</span></h3>
  <p>${escapeHtml(p.summary)}</p>
  <div class="chips">${p.techStack.map((t) => `<span class="chip">${escapeHtml(t)}</span>`).join('')}</div>
  ${links ? `<p class="links">${links}</p>` : ''}
</article>`
  })
  .join('\n')}`
}

export function seoPlugin(): Plugin {
  let config: ResolvedConfig | null = null
  let siteUrl = ''

  return {
    name: 'portfolio-seo',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
      siteUrl = normalizeSiteUrl(resolved.env.VITE_SITE_URL as string | undefined)
    },
    transformIndexHtml(html) {
      const jsonLd = JSON.stringify(personJsonLd(siteUrl)).replace(/</g, '\\u003c')
      const head: string[] = [`<script type="application/ld+json">${jsonLd}</script>`]
      let out = html
      if (siteUrl) {
        head.unshift(
          `<link rel="canonical" href="${siteUrl}/" />`,
          `<meta property="og:url" content="${siteUrl}/" />`,
        )
        out = out
          .replace(
            /property="og:image" content="[^"]*"/,
            `property="og:image" content="${siteUrl}${OG_IMAGE}"`,
          )
          .replace(
            /name="twitter:image" content="[^"]*"/,
            `name="twitter:image" content="${siteUrl}${OG_IMAGE}"`,
          )
      }
      if (!/name="robots"/.test(out)) {
        head.unshift('<meta name="robots" content="index,follow" />')
      }
      return out.replace('</head>', `${head.join('\n    ')}\n  </head>`)
    },
    closeBundle() {
      if (!config) return
      const outDir = path.resolve(config.root, config.build.outDir)
      const write = (rel: string, content: string) => {
        const target = path.join(outDir, rel)
        mkdirSync(path.dirname(target), { recursive: true })
        writeFileSync(target, content, 'utf8')
      }
      const lastmod = new Date().toISOString().slice(0, 10)

      write(
        'about/index.html',
        pageHtml({
          title: `About ${PROFILE.fullName} — ${PROFILE.role}`,
          description: PROFILE.bio.join(' ').slice(0, 300),
          path: '/about/',
          siteUrl,
          body: aboutBody(),
          jsonLd: personJsonLd(siteUrl),
        }),
      )
      write(
        'projects/index.html',
        pageHtml({
          title: `Projects — ${PROFILE.fullName}`,
          description: `Projects built by ${PROFILE.fullName}: ${PROFILE.projects.map((p) => p.title).join(', ')}.`,
          path: '/projects/',
          siteUrl,
          body: projectsBody(),
          jsonLd: projectsJsonLd(siteUrl, PROFILE.projects),
        }),
      )

      const robots = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /lock',
        ...(siteUrl ? ['', `Sitemap: ${siteUrl}/sitemap.xml`] : []),
        '',
      ].join('\n')
      write('robots.txt', robots)

      if (siteUrl) {
        const urls = ['/', '/about/', '/projects/', '/files/CV.pdf']
        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${siteUrl}${u}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`
        write('sitemap.xml', xml)
      }
    },
  }
}
