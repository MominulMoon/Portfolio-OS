/**
 * Local Wisp proxy for the Unkernel terminal's guest networking.
 *
 * Browsers cannot open raw TCP sockets, so the Linux guest's connections are
 * tunneled over a single WebSocket to this server, which then dials the real
 * TCP connections. Start it with `pnpm dev:wisp`, then point the web app at it:
 *
 *   VITE_UNKERNEL_WISP=ws://127.0.0.1:5001/
 *
 * Hardening defaults:
 *   - only ports 80/443 may be dialed (enough for apk, curl, git over HTTPS)
 *   - loopback and private IP targets are refused by wisp-js
 *   - WebSocket upgrades from unknown origins are dropped
 *
 * Production: deploy an instance on a VPS behind a TLS-terminating reverse
 * proxy (wss://), set WISP_ALLOWED_ORIGINS to your site origin, and point
 * VITE_UNKERNEL_WISP at it.
 */
import http from 'node:http'
import { server as wisp } from '@mercuryworkshop/wisp-js/server'

const PORT = Number(process.env.WISP_PORT ?? 5001)
const HOST = process.env.WISP_HOST ?? '127.0.0.1'

// Alpine's mirrors (dl-cdn.alpinelinux.org) are reached on plain web ports.
// Add extra comma-separated ports via WISP_EXTRA_PORTS (e.g. 2376,22 for remote docker-cli).
const extraPorts = (process.env.WISP_EXTRA_PORTS ?? '')
  .split(',')
  .map((p) => Number(p.trim()))
  .filter((p) => Number.isInteger(p) && p > 0 && p <= 65535)
wisp.options.port_whitelist = Array.from(new Set([80, 443, ...extraPorts]))
wisp.options.stream_limit_total = 32

// Comma-separated list of page origins allowed to open the WebSocket.
// Falls back to the local Vite dev server when unset.
const allowedOrigins = (process.env.WISP_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
const effectiveOrigins =
  allowedOrigins.length > 0 ? allowedOrigins : ['http://localhost:5173', 'http://127.0.0.1:5173']

http
  .createServer((_req, res) => {
    res.writeHead(403, { 'Content-Type': 'text/plain' })
    res.end('Wisp proxy: WebSocket endpoint only\n')
  })
  .on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin ?? ''
    if (!effectiveOrigins.includes(origin)) {
      console.warn(`[wisp] refused WebSocket upgrade from origin: ${origin || '(none)'}`)
      socket.destroy()
      return
    }
    wisp.routeRequest(req, socket, head)
  })
  .listen(PORT, HOST, () => {
    console.log(`[wisp] listening on ws://${HOST}:${PORT}/`)
    console.log(`[wisp] allowed origins: ${effectiveOrigins.join(', ')}`)
    console.log(
      `[wisp] set VITE_UNKERNEL_WISP=ws://${HOST}:${PORT}/ in .env, then restart pnpm dev:web`,
    )
  })
