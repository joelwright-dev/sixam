import type { links, niches } from '../db/schema'

type Niche = Pick<typeof niches.$inferSelect, 'amazonTag' | 'ebayCampaignId' | 'storeUrl'>
type Link = Pick<typeof links.$inferSelect, 'kind' | 'label' | 'url'>
const EBAY_AU_ROTATION = '705-53470-19255-0'

const isHost = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`)

/** Adds the tracking that ties a sale back to one video. Throws a readable message when it can't. */
export function trackedUrl(kind: Link['kind'], raw: string, niche: Niche, videoId: number): string {
  let url: URL
  try { url = new URL(raw) } catch { throw new Error('That is not a full web address') }
  if (url.protocol !== 'https:') throw new Error('Links must start with https://')

  if (kind === 'ebay') {
    if (!niche.ebayCampaignId) throw new Error('Add your eBay campaign ID in Settings first')
    if (!isHost(url.hostname, 'ebay.com.au')) throw new Error('Use an ebay.com.au link')
    const tracking = { mkevt: '1', mkcid: '1', mkrid: EBAY_AU_ROTATION, campid: niche.ebayCampaignId, toolid: '10001', customid: `v${videoId}` }
    for (const [key, value] of Object.entries(tracking)) url.searchParams.set(key, value)
  }
  else if (kind === 'amazon') {
    if (!niche.amazonTag) throw new Error('Add your Amazon tracking ID in Settings first')
    if (!isHost(url.hostname, 'amazon.com.au')) throw new Error('Use an amazon.com.au link')
    url.searchParams.set('tag', niche.amazonTag)
  }
  else if (kind === 'store') {
    if (!niche.storeUrl) throw new Error('Add this niche\'s store address in Settings first')
    if (url.hostname !== new URL(niche.storeUrl).hostname) throw new Error('That link is not on this niche\'s store')
    url.searchParams.set('utm_source', 'youtube')
    url.searchParams.set('utm_medium', 'video')
    url.searchParams.set('utm_campaign', `v${videoId}`)
  }
  return url.toString()
}

/** The description as it will be published. The disclosure can't be left off when a link pays commission. */
export function fullDescription(body: string, items: Link[]): string {
  const paid = items.filter(l => l.kind === 'ebay' || l.kind === 'amazon' || l.kind === 'other')
  const blocks: string[] = []
  if (paid.length) {
    let note = 'Some links below are affiliate links. I earn a commission if you buy through them.'
    if (paid.some(l => l.kind === 'amazon')) note += ' As an Amazon Associate I earn from qualifying purchases.'
    blocks.push(note)
  }
  if (body.trim()) blocks.push(body.trim())
  if (items.length) blocks.push(items.map(l => `${l.label}${l.kind === 'store' ? '' : ' (affiliate link)'}: ${l.url}`).join('\n'))
  return blocks.join('\n\n')
}
