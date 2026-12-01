import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { GoogleGenAI } from '@google/genai'
import { z } from 'zod'
import { buildPortfolioContext } from '../lib/portfolio-context.js'

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  previousInteractionId: z.string().max(200).optional(),
})

export const chatRoute = new Hono().post(
  '/',
  zValidator('json', chatSchema),
  async (c) => {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return c.json({ error: 'GEMINI_API_KEY is not configured on the server.' }, 500)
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
      })
    } catch (err) {
      console.error('Moon GPT error:', err)
      return c.json({ error: 'Moon GPT failed to generate a response. Please try again.' }, 502)
    }
  },
)
