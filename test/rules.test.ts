import { describe, expect, it } from 'vitest'
import { DEFAULT_WEIGHTS, scoreTopic } from '../server/utils/score'
import { fullDescription, trackedUrl } from '../server/utils/links'
import { blockers, similarity } from '../server/utils/review'

const niche = { amazonTag: 'joel-22', ebayCampaignId: '5338000000', storeUrl: 'https://shop.example.com' }

describe('scoring', () => {
  it('spans 0 to 100 and rewards low competition and effort', () => {
    expect(scoreTopic({ demand: 10, competition: 0, shelfLife: 10, incomeFit: 10, effort: 0 }, DEFAULT_WEIGHTS)).toBe(100)
    expect(scoreTopic({ demand: 0, competition: 10, shelfLife: 0, incomeFit: 0, effort: 10 }, DEFAULT_WEIGHTS)).toBe(0)
  })
  it('survives zero weights and out-of-range signals', () => {
    expect(scoreTopic({ demand: 5, competition: 5, shelfLife: 5, incomeFit: 5, effort: 5 }, { demand: 0, competition: 0, shelfLife: 0, incomeFit: 0, effort: 0 })).toBe(0)
    expect(scoreTopic({ demand: 99, competition: -4, shelfLife: Number.NaN, incomeFit: 10, effort: 0 }, DEFAULT_WEIGHTS)).toBe(85)
  })
})

describe('links', () => {
  it('ties an eBay sale to the video and keeps the item address', () => {
    const url = new URL(trackedUrl('ebay', 'https://www.ebay.com.au/itm/123?var=9', niche, 42))
    expect(url.pathname).toBe('/itm/123')
    expect(Object.fromEntries(url.searchParams)).toEqual({ var: '9', mkevt: '1', mkcid: '1', mkrid: '705-53470-19255-0', campid: '5338000000', toolid: '10001', customid: 'v42' })
  })
  it('replaces someone else\'s Amazon tag', () => {
    expect(new URL(trackedUrl('amazon', 'https://www.amazon.com.au/dp/B0?tag=other-22', niche, 1)).searchParams.getAll('tag')).toEqual(['joel-22'])
  })
  it('refuses look-alike hosts, plain http and missing accounts', () => {
    expect(() => trackedUrl('ebay', 'https://ebay.com.au.evil.com/itm/1', niche, 1)).toThrow('ebay.com.au')
    expect(() => trackedUrl('other', 'http://x.com', niche, 1)).toThrow('https')
    expect(() => trackedUrl('amazon', 'https://amazon.com.au/dp/1', { ...niche, amazonTag: '' }, 1)).toThrow('Settings')
    expect(() => trackedUrl('store', 'https://other.com/shirt', niche, 1)).toThrow('store')
  })
  it('discloses affiliate links first, and not for the owner\'s own store', () => {
    const paid = fullDescription('Body', [{ kind: 'amazon', label: 'Gauge', url: 'https://a' }])
    expect(paid.indexOf('affiliate links')).toBeLessThan(paid.indexOf('Body'))
    expect(paid).toContain('As an Amazon Associate')
    expect(fullDescription('Body', [{ kind: 'store', label: 'Shirt', url: 'https://s' }])).not.toContain('commission')
  })
})

describe('upload gate', () => {
  const ready = { title: 'T', script: 'S', claims: [{ text: 'c', checked: true, source: '' }], checks: { mechanics: true, original: true, watched: true }, realisticAi: false, status: 'making' as const }
  it('passes only when everything is done', () => {
    expect(blockers(ready, '')).toEqual([])
    expect(blockers({ ...ready, claims: [{ text: 'c', checked: false, source: '' }] }, '')).toHaveLength(1)
    expect(blockers({ ...ready, realisticAi: null }, '')).toHaveLength(1)
    expect(blockers({ ...ready, title: 'x'.repeat(101) }, '')).toHaveLength(1)
    expect(blockers({ ...ready, title: 'a < b' }, '')).toHaveLength(1)
    expect(blockers({ ...ready, status: 'uploaded' }, '')).toHaveLength(1)
    expect(blockers(ready, 'é'.repeat(2501))).toHaveLength(1)
  })
})

describe('similarity', () => {
  it('finds reused scripts and ignores different ones', () => {
    expect(similarity('the oil film keeps the shaft away from metal', 'the oil film keeps the shaft away from metal')).toBe(1)
    expect(similarity('the oil film keeps the shaft away', 'a belt drives both camshafts in time')).toBe(0)
    expect(similarity('', 'x')).toBe(0)
  })
})
