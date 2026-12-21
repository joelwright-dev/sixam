import type { niches } from '../db/schema'

type Niche = typeof niches.$inferSelect
const API = 'https://www.googleapis.com/youtube/v3'
export const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/yt-analytics-monetary.readonly',
]

export class GoogleError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

async function google(url: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
  if (response.ok) return response
  const detail = await response.json().catch(() => null) as { error?: { message?: string } | string, error_description?: string } | null
  const message = typeof detail?.error === 'object' ? detail.error.message : detail?.error_description ?? detail?.error
  throw new GoogleError(response.status, String(message ?? `status ${response.status}`))
}

export async function tokens(params: Record<string, string>): Promise<{ access_token: string, refresh_token?: string, scope?: string }> {
  const { googleClientId, googleClientSecret } = useRuntimeConfig()
  const response = await google('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: googleClientId, client_secret: googleClientSecret, ...params }),
  })
  return response.json()
}

export async function accessToken(niche: Niche): Promise<string> {
  if (!niche.youtubeToken) throw fail('Connect this niche\'s YouTube channel in Settings first')
  try {
    return (await tokens({ grant_type: 'refresh_token', refresh_token: decrypt(niche.youtubeToken) })).access_token
  }
  catch (error) {
    if (error instanceof GoogleError && error.status === 400) throw fail('YouTube access has expired. Reconnect the channel in Settings')
    throw error
  }
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` })

export async function myChannel(token: string): Promise<{ id: string, title: string } | undefined> {
  const result = await (await google(`${API}/channels?part=snippet&mine=true`, { headers: auth(token) })).json()
  const item = result.items?.[0]
  return item && { id: item.id, title: item.snippet.title }
}

export interface UploadRequest { title: string, description: string, realisticAi: boolean, size: number, type: string, origin: string, publishAt?: string }

/** Opens an upload session. The browser then sends the file straight to YouTube, so it never passes through Vercel's 4.5 MB limit. */
export async function openUpload(token: string, r: UploadRequest): Promise<string> {
  const response = await google('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      ...auth(token),
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(r.size),
      'X-Upload-Content-Type': r.type,
      'Origin': r.origin,
    },
    body: JSON.stringify({
      snippet: { title: r.title, description: r.description, categoryId: '27', defaultLanguage: 'en-AU' },
      status: {
        privacyStatus: 'private',
        ...(r.publishAt ? { publishAt: r.publishAt } : {}),
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: r.realisticAi,
      },
    }),
  })
  const location = response.headers.get('location')
  if (!location) throw new GoogleError(502, 'YouTube did not return an upload address')
  return location
}

export interface RemoteVideo { id: string, channelId: string, privacy: string }
export async function remoteVideos(token: string, ids: string[]): Promise<RemoteVideo[]> {
  const out: RemoteVideo[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const query = new URLSearchParams({ part: 'snippet,status', id: ids.slice(i, i + 50).join(',') })
    const result = await (await google(`${API}/videos?${query}`, { headers: auth(token) })).json()
    for (const v of result.items ?? []) out.push({ id: v.id, channelId: v.snippet.channelId, privacy: v.status.privacyStatus })
  }
  return out
}

export interface VideoStats { id: string, views: number, minutes: number, averageSeconds: number, revenue: number | null }

/** Lifetime figures per video, in AUD. Revenue is null until the channel is in the Partner Program. */
export async function videoStats(token: string, ids: string[], since: Date): Promise<VideoStats[]> {
  const out: VideoStats[] = []
  for (let i = 0; i < ids.length; i += 200) {
    const load = async (money: boolean) => {
      const query = new URLSearchParams({
        ids: 'channel==MINE',
        startDate: since.toISOString().slice(0, 10),
        endDate: new Date().toISOString().slice(0, 10),
        metrics: `views,estimatedMinutesWatched,averageViewDuration${money ? ',estimatedRevenue' : ''}`,
        dimensions: 'video',
        filters: `video==${ids.slice(i, i + 200).join(',')}`,
        sort: '-views',
        maxResults: '200',
        ...(money ? { currency: 'AUD' } : {}),
      })
      return (await google(`https://youtubeanalytics.googleapis.com/v2/reports?${query}`, { headers: auth(token) })).json()
    }
    let money = true
    const result = await load(true).catch((error) => {
      if (!(error instanceof GoogleError) || ![400, 401, 403].includes(error.status)) throw error
      money = false
      return load(false)
    })
    for (const [id, views, minutes, seconds, revenue] of result.rows ?? []) {
      out.push({ id, views, minutes, averageSeconds: Math.round(seconds), revenue: money ? revenue : null })
    }
  }
  return out
}

export interface Rising { id: string, title: string, channel: string, views: number, subscribers: number, ageDays: number }

/** Recent videos that pulled far more views than their channel's size explains. */
export async function risingVideos(search: string): Promise<Rising[]> {
  const { youtubeApiKey } = useRuntimeConfig()
  if (!youtubeApiKey) throw new Error('Add NUXT_YOUTUBE_API_KEY to use YouTube searches')
  const get = async (path: string, params: Record<string, string>) =>
    (await google(`${API}/${path}?${new URLSearchParams({ ...params, key: youtubeApiKey })}`)).json()

  const publishedAfter = new Date(Date.now() - 90 * 86_400_000).toISOString()
  const hits = await get('search', { part: 'id', type: 'video', q: search, order: 'viewCount', publishedAfter, maxResults: '50', relevanceLanguage: 'en' })
  const ids: string[] = (hits.items ?? []).map((h: { id: { videoId: string } }) => h.id.videoId)
  if (!ids.length) return []
  const list = await get('videos', { part: 'snippet,statistics', id: ids.join(',') })
  const channelIds = [...new Set((list.items ?? []).map((v: { snippet: { channelId: string } }) => v.snippet.channelId))] as string[]
  const channels = await get('channels', { part: 'statistics', id: channelIds.join(',') })
  const subscribers = new Map<string, number>((channels.items ?? []).map((c: { id: string, statistics: { subscriberCount?: string } }) => [c.id, Number(c.statistics.subscriberCount ?? 0)]))

  return (list.items ?? [])
    .map((v: { id: string, snippet: { title: string, channelId: string, channelTitle: string, publishedAt: string }, statistics: { viewCount?: string } }) => ({
      id: v.id,
      title: v.snippet.title,
      channel: v.snippet.channelTitle,
      views: Number(v.statistics.viewCount ?? 0),
      subscribers: subscribers.get(v.snippet.channelId) ?? 0,
      ageDays: Math.max(1, Math.round((Date.now() - Date.parse(v.snippet.publishedAt)) / 86_400_000)),
    }))
    .filter((v: Rising) => v.views >= 10_000 && v.views >= 2 * v.subscribers)
}
