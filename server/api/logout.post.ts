export default ownerHandler(async (event) => { await clearUserSession(event); return { ok: true } })
