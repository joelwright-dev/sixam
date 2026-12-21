import type { H3Event } from 'h3'
export const redirectUri = (event: H3Event) => `${getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin}/api/youtube/callback`
