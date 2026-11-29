import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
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
import { statsRoute } from './routes/stats.js'

const app = new Hono()

app.use('*', logger())
app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (!origin) return '*'
      if (process.env.CORS_ORIGIN && origin === process.env.CORS_ORIGIN) return origin
      if (origin.endsWith('.vercel.app') || origin.startsWith('http://localhost:')) return origin
      return process.env.CORS_ORIGIN ?? origin
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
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
  .route('/stats', statsRoute)

app.notFound((c) => c.json({ error: 'Not Found' }, 404))
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Internal Server Error' }, 500)
})

export type AppType = typeof routes
export default app
