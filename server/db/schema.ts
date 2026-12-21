import { boolean, index, integer, jsonb, pgTable, real, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'

/** Each signal is 0-10. Competition and effort count against a topic. */
export interface Signals { demand: number, competition: number, shelfLife: number, incomeFit: number, effort: number }
export interface Evidence { views?: number, subscribers?: number, ageDays?: number, channel?: string }
export interface Claim { text: string, checked: boolean, source: string }
export interface Checks { mechanics: boolean, original: boolean, watched: boolean }

const created = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

/** A niche is a workspace: its own channel, store, style and scoring. */
export const niches = pgTable('niches', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  brief: text('brief').notNull().default(''),
  weights: jsonb('weights').$type<Signals>().notNull(),
  hourlyRateCents: integer('hourly_rate_cents').notNull().default(0),
  storeUrl: text('store_url').notNull().default(''),
  amazonTag: text('amazon_tag').notNull().default(''),
  ebayCampaignId: text('ebay_campaign_id').notNull().default(''),
  youtubeChannelId: text('youtube_channel_id'),
  youtubeChannelTitle: text('youtube_channel_title'),
  youtubeToken: text('youtube_token'),
  createdAt: created(),
})

export const sources = pgTable('sources', {
  id: serial('id').primaryKey(),
  nicheId: integer('niche_id').notNull().references(() => niches.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'feed' | 'youtube'>().notNull(),
  value: text('value').notNull(),
  lastError: text('last_error'),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }),
}, t => [uniqueIndex('sources_unique').on(t.nicheId, t.kind, t.value)])

export const topics = pgTable('topics', {
  id: serial('id').primaryKey(),
  nicheId: integer('niche_id').notNull().references(() => niches.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull().default(''),
  url: text('url').notNull().default(''),
  origin: text('origin').notNull(),
  kind: text('kind').$type<'news' | 'evergreen'>().notNull(),
  evidence: jsonb('evidence').$type<Evidence>().notNull().default({}),
  status: text('status').$type<'inbox' | 'approved' | 'rejected' | 'made'>().notNull().default('inbox'),
  rejectReason: text('reject_reason'),
  signals: jsonb('signals').$type<Signals>(),
  score: integer('score'),
  scoreReason: text('score_reason'),
  createdAt: created(),
}, t => [uniqueIndex('topics_unique').on(t.nicheId, t.key), index('topics_status').on(t.nicheId, t.status)])

export const options = pgTable('options', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  angle: text('angle').notNull(),
  hook: text('hook').notNull(),
  outline: jsonb('outline').$type<string[]>().notNull(),
  titles: jsonb('titles').$type<string[]>().notNull(),
  thumbnails: jsonb('thumbnails').$type<string[]>().notNull(),
  products: jsonb('products').$type<string[]>().notNull(),
})

export const videos = pgTable('videos', {
  id: serial('id').primaryKey(),
  nicheId: integer('niche_id').notNull().references(() => niches.id, { onDelete: 'cascade' }),
  // One video per topic: variants are tested inside a video, never uploaded as near-duplicates.
  topicId: integer('topic_id').notNull().unique().references(() => topics.id, { onDelete: 'cascade' }),
  optionId: integer('option_id').references(() => options.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  script: text('script').notNull().default(''),
  claims: jsonb('claims').$type<Claim[]>().notNull().default([]),
  checks: jsonb('checks').$type<Checks>().notNull().default({ mechanics: false, original: false, watched: false }),
  realisticAi: boolean('realistic_ai'),
  predictedScore: integer('predicted_score'),
  reviewMinutes: integer('review_minutes').notNull().default(0),
  status: text('status').$type<'making' | 'uploaded'>().notNull().default('making'),
  youtubeId: text('youtube_id').unique(),
  privacy: text('privacy'),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }),
  views: integer('views').notNull().default(0),
  minutesWatched: real('minutes_watched').notNull().default(0),
  averageSeconds: integer('average_seconds').notNull().default(0),
  syncedAt: timestamp('synced_at', { withTimezone: true }),
  createdAt: created(),
})

export const links = pgTable('links', {
  id: serial('id').primaryKey(),
  videoId: integer('video_id').notNull().references(() => videos.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'ebay' | 'amazon' | 'store' | 'other'>().notNull(),
  label: text('label').notNull(),
  url: text('url').notNull(),
})

/** Money in AUD cents. Amounts are always positive; `kind` gives the direction. */
export const ledger = pgTable('ledger', {
  id: serial('id').primaryKey(),
  videoId: integer('video_id').notNull().references(() => videos.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'income' | 'cost'>().notNull(),
  source: text('source').$type<'ads' | 'affiliate' | 'store' | 'sponsor' | 'ai' | 'production' | 'other'>().notNull(),
  cents: integer('cents').notNull(),
  note: text('note').notNull().default(''),
  // Set on synced rows so a repeat sync replaces the figure instead of adding to it.
  syncKey: text('sync_key').unique(),
  createdAt: created(),
}, t => [index('ledger_video').on(t.videoId)])

export const loginAttempts = pgTable('login_attempts', {
  id: serial('id').primaryKey(),
  ip: text('ip').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
}, t => [index('login_attempts_ip').on(t.ip, t.at)])
