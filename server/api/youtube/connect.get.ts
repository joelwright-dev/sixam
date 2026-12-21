import { randomBytes } from 'node:crypto'
export default ownerHandler(async (event) => {
  const { googleClientId, googleClientSecret } = useRuntimeConfig()
  if (!googleClientId || !googleClientSecret) throw fail('Set the Google client ID and secret first', 500)
  const niche = Number(getQuery(event).niche)
  if (!Number.isSafeInteger(niche)) throw fail('Choose a niche')
  const state = `${niche}.${randomBytes(24).toString('base64url')}`
  setCookie(event, 'yt_state', state, { httpOnly: true, secure: !import.meta.dev, sameSite: 'lax', maxAge: 600, path: '/api/youtube' })
  return sendRedirect(event, `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: googleClientId, redirect_uri: redirectUri(event), response_type: 'code', scope: SCOPES.join(' '), access_type: 'offline', prompt: 'consent select_account', state,
  })}`)
})
