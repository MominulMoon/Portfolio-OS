import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { GoogleGenAI } from '@google/genai'
import { z } from 'zod'
import { isAdminRequest, requireAdmin } from '../lib/auth.js'
import {
  consumeChatQuota,
  getChatQuota,
  getChatUsageSummary,
  getMinuteChatLimit,
  MAX_DAILY_CHAT_LIMIT,
  MIN_DAILY_CHAT_LIMIT,
  refundChatQuota,
  resolveChatSubjects,
  setEffectiveDailyChatLimit,
} from '../lib/chat-limiter.js'
import { buildPortfolioContext } from '../lib/portfolio-context.js'
import { rateLimit } from '../lib/rate-limit.js'

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  previousInteractionId: z.string().max(200).optional(),
})

const updateLimitSchema = z.object({
  dailyLimit: z.number().int().min(MIN_DAILY_CHAT_LIMIT).max(MAX_DAILY_CHAT_LIMIT),
})

// Each question costs a Gemini call paid for by the owner; cap both per-minute bursts
// and per-user daily usage (persisted in Postgres, bypassed for authenticated Admins).
export const chatRoute = new Hono()
  .get('/limit', async (c) => {
    const unlimited = await isAdminRequest(c.req.header('Authorization'))
    const subjects = unlimited ? [] : resolveChatSubjects(c)
    const quota = await getChatQuota(subjects, { unlimited })

    c.header('Cache-Control', 'no-store')
    return c.json({ quota, minuteLimit: getMinuteChatLimit() })
  })
  .get('/admin/stats', requireAdmin, async (c) => {
    c.header('Cache-Control', 'no-store')
    const summary = await getChatUsageSummary()
    return c.json(summary)
  })
  .put('/admin/limit', requireAdmin, zValidator('json', updateLimitSchema), async (c) => {
    const { dailyLimit } = c.req.valid('json')
    const saved = await setEffectiveDailyChatLimit(dailyLimit)
    return c.json({ ok: true, dailyLimit: saved })
  })
  .post(
    '/',
    rateLimit({
      windowMs: 60_000,
      max: () => getMinuteChatLimit(),
      skip: (c) => isAdminRequest(c.req.header('Authorization')),
      message: 'Too many questions in a minute — please wait a moment before asking M again.',
    }),
    zValidator('json', chatSchema),
    async (c) => {
      const apiKey = process.env.GEMINI_API_KEY
      if (!apiKey) {
        return c.json({ error: 'GEMINI_API_KEY is not configured on the server.' }, 500)
      }

      const unlimited = await isAdminRequest(c.req.header('Authorization'))
      const subjects = unlimited ? [] : resolveChatSubjects(c)
      const check = await consumeChatQuota(subjects, { unlimited })

      c.header('X-Chat-Limit', String(check.quota.limit))
      c.header('X-Chat-Remaining', String(check.quota.remaining))
      c.header('X-Chat-Reset', check.quota.resetsAt)

      if (!check.allowed) {
        c.header('Retry-After', String(check.retryAfterSeconds))
        c.header('Cache-Control', 'no-store')
        return c.json(
          {
            error: `Daily limit reached (${check.quota.limit} questions/day). Please come back after reset.`,
            quota: check.quota,
          },
          429,
        )
      }

      const { message, previousInteractionId } = c.req.valid('json')

      try {
        const ai = new GoogleGenAI({ apiKey })
        // Built from the same PROFILE as the web app, overlaid with live DB rows —
        // so what M knows can never drift from what visitors see.
        const systemInstruction = await buildPortfolioContext()

        const interaction = await ai.interactions.create({
          model: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
          input: message,
          system_instruction: systemInstruction,
          ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
        })

        return c.json({
          reply: interaction.output_text ?? 'I could not generate a response right now.',
          interactionId: interaction.id,
          quota: check.quota,
        })
      } catch (err) {
        console.error('Moon GPT error:', err)
        const refundedQuota = unlimited ? check.quota : await refundChatQuota(subjects)
        return c.json(
          {
            error: 'Moon GPT failed to generate a response. Please try again.',
            quota: refundedQuota,
          },
          502,
        )
      }
    },
  )
