import { eq } from 'drizzle-orm'
import { niches } from '../../db/schema'
export default ownerHandler(async (event) => {
  const { state, code, error } = getQuery(event)
  const expected = getCookie(event, 'yt_state')
  deleteCookie(event, 'yt_state', { path: '/api/youtube' })
  if (!expected || state !== expected) throw fail('This sign-in link has expired. Start again from Settings')
  const nicheId = Number(expected.split('.')[0])
  const back = (message: string) => sendRedirect(event, `/settings?${new URLSearchParams({ message })}`)
  if (error || typeof code !== 'string') return back('YouTube was not connected')
  try {
    const grant = await tokens({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(event) })
    if (!grant.refresh_token) return back('Google did not give lasting access. Try connecting again')
    if (!SCOPES.every(s => grant.scope?.split(' ').includes(s))) return back('Tick every permission on the Google screen, then try again')
    const channel = await myChannel(grant.access_token)
    if (!channel) return back('That Google account has no YouTube channel')
    await (await useDb()).update(niches).set({ youtubeToken: encrypt(grant.refresh_token), youtubeChannelId: channel.id, youtubeChannelTitle: channel.title }).where(eq(niches.id, nicheId))
    return back(`Connected ${channel.title}`)
  }
  catch (e) { if (e instanceof GoogleError) return back(`YouTube: ${e.message}`); throw e }
})
