// Read by the proxy too, so nothing heavy may be imported here.

/** Members stay signed in this long after their last visit to a member page (S2). */
export const SIGNED_IN_DAYS = 180;
export const MEMBER_COOKIE = 'uye';

export const memberCookie = (siteUrl: string) =>
  ({ httpOnly: true, secure: siteUrl.startsWith('https:'), sameSite: 'lax', path: '/', maxAge: SIGNED_IN_DAYS * 86_400 }) as const;
