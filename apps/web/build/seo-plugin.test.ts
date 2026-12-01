import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { ResolvedConfig } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import { seoPlugin } from './seo-plugin'

const tmpDirs: string[] = []

function build(siteUrl?: string) {
  const root = mkdtempSync(path.join(tmpdir(), 'moon-seo-'))
  tmpDirs.push(root)
  const plugin = seoPlugin()
  const config = {
    root,
    build: { outDir: 'dist' },
    env: { VITE_SITE_URL: siteUrl },
  } as unknown as ResolvedConfig
  plugin.configResolved?.(config)
  return { root, plugin }
}

const indexHtml = `<!doctype html><html><head><meta property="og:image" content="/images/og.png" /><meta name="twitter:image" content="/images/og.png" /></head><body></body></html>`

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('seoPlugin', () => {
  it('injects JSON-LD Person and absolute URLs when VITE_SITE_URL is set', () => {
    const { plugin } = build('https://moon.example')
    const out = plugin.transformIndexHtml?.(indexHtml, {} as never) as string
    expect(out).toContain('<link rel="canonical" href="https://moon.example/" />')
    expect(out).toContain('<meta property="og:url" content="https://moon.example/" />')
    expect(out).toContain('property="og:image" content="https://moon.example/images/og.png"')
    expect(out).toContain('name="twitter:image" content="https://moon.example/images/og.png"')
    expect(out).toContain('<script type="application/ld+json">')
    const jsonLd = JSON.parse(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(out)?.[1] ?? '{}',
    )
    expect(jsonLd['@type']).toBe('Person')
    expect(jsonLd.url).toBe('https://moon.example')
    expect(jsonLd.sameAs).toEqual(expect.arrayContaining([expect.stringContaining('github.com')]))
    expect(jsonLd).not.toContain('Adobe XD')
  })

  it('keeps relative asset URLs when VITE_SITE_URL is not set', () => {
    const { plugin } = build(undefined)
    const out = plugin.transformIndexHtml?.(indexHtml, {} as never) as string
    expect(out).not.toContain('rel="canonical"')
    expect(out).toContain('property="og:image" content="/images/og.png"')
    expect(out).toContain('application/ld+json')
  })

  it('writes static pages, robots.txt and sitemap.xml at the end of the build', () => {
    const { root, plugin } = build('moon.example/') // also normalises a missing scheme
    plugin.closeBundle?.()
    const dist = path.join(root, 'dist')

    const about = readFileSync(path.join(dist, 'about/index.html'), 'utf8')
    expect(about).toContain('<meta name="robots" content="index,follow" />')
    expect(about).toContain('<link rel="canonical" href="https://moon.example/about/" />')
    expect(about).toContain('Portfolio Website') // projects are summarised on the about page too
    expect(about).not.toContain('undefined')

    const projects = readFileSync(path.join(dist, 'projects/index.html'), 'utf8')
    expect(projects).toContain('ItemList')
    expect(projects).toContain('Live demo')
    expect(projects).toContain('href="/?app=about&amp;tab=projects"')

    const robots = readFileSync(path.join(dist, 'robots.txt'), 'utf8')
    expect(robots).toContain('Disallow: /api/')
    expect(robots).toContain('Sitemap: https://moon.example/sitemap.xml')

    const sitemap = readFileSync(path.join(dist, 'sitemap.xml'), 'utf8')
    expect(sitemap).toContain('<loc>https://moon.example/about/</loc>')
    expect(existsSync(path.join(dist, 'sw.js'))).toBe(false) // the plugin only writes its own files
  })
})
