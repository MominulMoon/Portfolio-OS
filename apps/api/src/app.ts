import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { isAllowedOrigin } from './lib/cors.js'
import { healthRoute } from './routes/health.js'
import { projectsRoute } from './routes/projects.js'
import { contactRoute } from './routes/contact.js'
import { chatRoute } from './routes/chat.js'
import { authRoute } from './routes/auth.js'
import { profileRoute } from './routes/profile.js'
import { desktopRoute } from './routes/desktop.js'
import { motionRoute } from './routes/motion.js'
import { guestbookRoute } from './routes/guestbook.js'
import { analyticsRoute } from './routes/analytics.js'
import { githubRoute } from './routes/github.js'
import { statsRoute } from './routes/stats.js'

const app = new Hono()

app.use('*', logger())
app.use('*', async (c, next) => {
  await next()
  // API responses are per-visitor; never let a shared cache serve one user's data to another.
  if (c.req.path.startsWith('/api/')) c.header('Vary', 'Origin')
})
app.use(
  '/api/*',
  cors({
    // Only explicitly allowed origins are reflected back (see lib/cors.ts).
    origin: (origin) => (isAllowedOrigin(origin) ? origin || '*' : ''),
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Authorization', 'Content-Type'],
    maxAge: 600,
  }),
)

const routes = app
  .basePath('/api')
  .route('/health', healthRoute)
  .route('/auth', authRoute)
  .route('/projects', projectsRoute)
  .route('/profile', profileRoute)
  .route('/desktop', desktopRoute)
  .route('/contact', contactRoute)
  .route('/chat', chatRoute)
  .route('/motion', motionRoute)
  .route('/guestbook', guestbookRoute)
  .route('/analytics', analyticsRoute)
  .route('/github', githubRoute)
  .route('/stats', statsRoute)

app.notFound((c) => c.json({ error: 'Not Found' }, 404))
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Internal Server Error' }, 500)
})

export type AppType = typeof routes
export default app
