import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { tr } from '@payloadcms/translations/languages/tr';
import { buildConfig } from 'payload';
import { BoardUsers } from '@/shared/collections/board-users';
import { Members } from '@/shared/collections/members';
import { LogEntries, RecoveryCodes, SignInCodes } from '@/shared/collections/sign-in';
import { env } from '@/shared/env';
import { isLocalDatabase } from '@/shared/local-database';
import { localMail } from '@/shared/mail';

const src = path.dirname(fileURLToPath(import.meta.url));

// A builder's computer never connects to the live database.
if (!process.env.VERCEL && !isLocalDatabase(env.databaseUrl)) {
  throw new Error('DATABASE_URL must point to a database on this computer.');
}

export default buildConfig({
  serverURL: env.portalUrl, // sign-in cookies are only accepted from pages of the portal
  secret: env.payloadSecret,
  routes: { admin: '/cms' },
  auth: { jwtOrder: ['cookie'] },
  collections: [Members, BoardUsers, LogEntries, SignInCodes, RecoveryCodes],
  email: localMail,
  db: postgresAdapter({
    pool: { connectionString: env.databaseUrl },
    push: false, // the database changes only through migrations, here and online
    migrationDir: path.join(src, 'migrations'),
  }),
  admin: {
    user: BoardUsers.slug,
    avatar: 'default', // the other choice asks an outside service
    meta: { titleSuffix: ' | BFBD Yönetim' },
    importMap: { baseDir: src, importMapFile: path.join(src, 'app/(portal)/(cms)/cms/importMap.js') },
  },
  i18n: { supportedLanguages: { tr }, fallbackLanguage: 'tr' },
  graphQL: { disable: true },
  telemetry: false,
  typescript: { outputFile: path.join(src, 'payload-types.ts') },
});
