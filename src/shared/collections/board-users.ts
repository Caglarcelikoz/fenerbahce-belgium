import type { CollectionConfig, PayloadHandler } from 'payload';
import { levelFor, nobody } from '@/shared/access';
import { env } from '@/shared/env';
import { AREA_NAMES, reaches, ROLES } from '@/shared/roles/roles';

export const SESSION_SECONDS = 12 * 60 * 60;

/** The password is right, but there is no session yet: the code from the email comes first. */
export class SecondStepRequired extends Error {
  override name = 'SecondStepRequired';
  constructor(readonly userId: number) {
    super('A code is needed to sign in.');
  }
}

/** By name: after a change in the code, `pnpm dev` can hold two versions of the class, and `instanceof` then misses one. */
export const isSecondStep = (error: unknown): error is SecondStepRequired => error instanceof Error && error.name === 'SecondStepRequired';

declare module 'payload' {
  interface RequestContext {
    /** Set only by our own "new password" screen, which throws the session away again. */
    settingPassword?: boolean;
  }
}

const refuse: PayloadHandler = () => Response.json({ message: 'Not Found' }, { status: 404 });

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
  admin: { useAsTitle: 'name', hidden: true }, // has its own page, which logs changes and ends sessions
  custom: { area: 'system' },
  access: {
    admin: async ({ req }) => (await Promise.all(AREA_NAMES.map((area) => levelFor(req, area)))).some((level) => level !== 'none'),
    // Everyone sees their own account; the others only with access to the system area.
    read: async ({ req }) => {
      if (reaches(await levelFor(req, 'system'), 'view')) return true;
      return req.user?.collection === 'board-users' && { id: { equals: req.user.id } };
    },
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
    { name: 'role', label: 'Rol', type: 'select', required: true, options: Object.entries(ROLES).map(([value, label]) => ({ value, label })) },
    // Needed to act as a Reference (R7). One account per member.
    { name: 'member', label: 'Üye kaydı', type: 'relationship', relationTo: 'members', unique: true },
    { name: 'passwordSetAt', type: 'date', admin: { hidden: true } },
    { name: 'blockedAt', type: 'date', admin: { hidden: true } },
  ],
};
