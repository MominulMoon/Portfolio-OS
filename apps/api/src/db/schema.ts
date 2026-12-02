import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  imageUrl: text('image_url'),
  techStack: text('tech_stack').array().notNull().default([]),
  repoUrl: text('repo_url'),
  liveUrl: text('live_url'),
  featured: boolean('featured').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const desktopSettings = pgTable('desktop_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const profileInfo = pgTable('profile_info', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(),
  location: text('location').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  githubUrl: text('github_url').notNull(),
  linkedinUrl: text('linkedin_url').notNull(),
  codeforcesUrl: text('codeforces_url').notNull(),
  bio: text('bio').array().notNull().default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const motionPages = pgTable('motion_pages', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  published: boolean('published').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const guestbookEntries = pgTable('guestbook_entries', {
  id: serial('id').primaryKey(),
  author: text('author').notNull(),
  role: text('role').notNull().default('Visitor'),
  message: text('message').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const analyticsEvents = pgTable('analytics_events', {
  id: serial('id').primaryKey(),
  eventType: text('event_type').notNull(),
  target: text('target').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const chatUsage = pgTable(
  'chat_usage',
  {
    id: serial('id').primaryKey(),
    subjectHash: text('subject_hash').notNull(),
    usageDate: text('usage_date').notNull(),
    count: integer('count').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('chat_usage_subject_date_idx').on(table.subjectHash, table.usageDate)],
)

export type Project = typeof projects.$inferSelect
export type ContactMessage = typeof contactMessages.$inferSelect
export type ProfileInfoRow = typeof profileInfo.$inferSelect
export type MotionPageRow = typeof motionPages.$inferSelect
export type GuestbookEntryRow = typeof guestbookEntries.$inferSelect
export type ChatUsageRow = typeof chatUsage.$inferSelect
