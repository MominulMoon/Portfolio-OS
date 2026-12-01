/**
 * Canonical profile lives in the API package (`@portfolio/api/config`) so the
 * web app, the Moon GPT system prompt and the Stats API all read the same data.
 * This file only re-exports it to keep the existing `@/config/profile` imports.
 */
export * from '@portfolio/api/config'
