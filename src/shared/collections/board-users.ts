import type { CollectionConfig, PayloadHandler } from 'payload';
import { boardUsersOnly } from '@/shared/access';
import { env } from '@/shared/env';

export const SESSION_SECONDS = 12 * 60 * 60;

/** The password is right, but there is no session yet: the code from the email comes first. */
export class SecondStepRequired extends Error {
  constructor(readonly userId: number) {
    super('A code is needed to sign in.');
  }
}

declare module 'payload' {
  interface RequestContext {
    /** Set only by our own "new password" screen, which throws the session away again. */
    settingPassword?: boolean;
  }
}

const refuse: PayloadHandler = () => Response.json({ message: 'Not Found' }, { status: 404 });
const nobody = () => false;

export const BoardUsers: CollectionConfig = {
  slug: 'board-users',
  labels: { singular: 'Yönetim kullanıcısı', plural: 'Yönetim kullanıcıları' },
  auth: {
    tokenExpiration: SESSION_SECONDS,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    removeTokenFromResponses: true,
    cookies: { sameSite: 'Lax', secure: env.portalUrl.startsWith('https:') },
  },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'email', 'passwordSetAt'] },
  // Changes go through the page Kullanıcılar, which logs them and ends sessions.
  access: {
    admin: ({ req }) => req.user?.collection === 'board-users',
    read: boardUsersOnly,
    create: nobody,
    update: nobody,
    delete: nobody,
    unlock: nobody,
  },
  hooks: {
    // Payload runs this before every new session, whatever the way in. Nothing gets past it without the code.
    beforeLogin: [
      ({ context, user }) => {
        if (!context.settingPassword) throw new SecondStepRequired(user.id);
      },
    ],
    // Payload would extend the session at every refresh. Ours ends 12 hours after signing in.
    refresh: [
      ({ args, user }) => {
        const token = args.req.headers.get('cookie')?.match(/(?:^|;\s*)payload-token=([^;]+)/)?.[1] ?? '';
        const { exp } = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as { exp: number };
        return { exp, refreshedToken: token, setCookie: false, strategy: 'local-jwt', user };
      },
    ],
  },
  // Payload takes the first match, so these replace its own ways in.
  endpoints: ['/login', '/first-register', '/forgot-password', '/reset-password', '/unlock'].map((path) => ({
    path,
    method: 'post' as const,
    handler: refuse,
  })),
  fields: [
    { name: 'name', label: 'Ad soyad', type: 'text', required: true },
    { name: 'passwordSetAt', label: 'Parola belirlendi', type: 'date', admin: { readOnly: true } },
  ],
};
