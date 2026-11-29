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

const app = new Hono()

app.use('*', logger())
app.use(
  '/api/*',
  cors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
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

app.notFound((c) => c.json({ error: 'Not Found' }, 404))
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Internal Server Error' }, 500)
})

export type AppType = typeof routes
export default app
