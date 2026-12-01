/**
 * CORS allow-list.
 *
 * In production the web app and the API are served from the same origin (Vercel
 * rewrites), so CORS is only needed for local development and for any explicitly
 * allowed origin. Unknown origins are NOT reflected back.
 */

export function parseAllowedOrigins(value = process.env.CORS_ORIGIN ?? ''): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function isLoopback(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '::1'
  )
}

export function isAllowedOrigin(
  origin: string | undefined,
  allowed = parseAllowedOrigins(),
): boolean {
  // No Origin header: same-origin request, curl, server-to-server. Nothing to protect against.
  if (!origin) return true
  if (allowed.includes(origin)) return true

  try {
    const url = new URL(origin)
    if (url.protocol === 'http:' && isLoopback(url.hostname)) return true
  } catch {
    return false
  }

  if (process.env.CORS_ALLOW_VERCEL_PREVIEWS === 'true' && origin.endsWith('.vercel.app'))
    return true
  return false
}
