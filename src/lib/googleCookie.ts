// The two small answers both routes of «Увійти через Google» share (app/(app)/next/auth/google): the short HttpOnly cookie with
// this visit's one-time secrets and the way back to the login page with a message. Plain TypeScript.
export const GOOGLE_COOKIE = 'g-login'

/** Only for these routes, gone in `age` seconds; Lax, as the way back starts on Google's site. */
export const googleCookie = (pair: string, age: number, origin: string) =>
  `${pair}; Path=/next/auth/google; Max-Age=${age}; HttpOnly; SameSite=Lax${origin.startsWith('https://') ? '; Secure' : ''}`

export function toLogin(origin: string, message: string, cookie?: string): Response {
  return new Response(null, {
    status: 303,
    headers: {
      Location: `${origin}/login?error=${encodeURIComponent(message)}`,
      'Cache-Control': 'no-store',
      ...(cookie ? { 'Set-Cookie': cookie } : {}),
    },
  })
}
