import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { tr } from '@payloadcms/translations/languages/tr';
import { buildConfig } from 'payload';
import { collections, globals } from '@/shared/collections';
import { env } from '@/shared/env';
import { LANGUAGE_CODES, LANGUAGES_IN_TURKISH, MAIN } from '@/shared/languages/languages';
import { isLocalDatabase } from '@/shared/local-database';
import { payloadMail } from '@/shared/mail';
import { leftInEnglish } from '@/shared/payload-turkish';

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
  collections,
  globals,
  email: payloadMail,
  db: postgresAdapter({
    // Always check who is at the other end. `pg` reads "require" that way too, but warns that this will change.
    pool: { connectionString: env.databaseUrl.replace('sslmode=require', 'sslmode=verify-full') },
    push: false, // the database changes only through migrations, here and online
    migrationDir: path.join(src, 'migrations'),
  }),
  admin: {
    user: 'board-users',
    dateFormat: 'dd.MM.yyyy HH:mm',
    theme: 'light', // as the rest of the portal
    // Only the places Payload offers for this, so an update does not break them.
    components: { graphics: { Icon: '/portal/cms/brand#Icon' }, header: ['/portal/cms/frame#CmsBar'], Nav: '/portal/cms/frame#CmsSide', views: { dashboard: { Component: '/portal/cms/overview#Overview' } } },
    avatar: 'default', // the other choice asks an outside service
    meta: { titleSuffix: ' | BFBD Yönetim' },
    importMap: { baseDir: src, importMapFile: path.join(src, 'app/(portal)/(cms)/cms/importMap.js') },
  },
  // The portal itself is in Turkish only; the content of the site has four languages.
  i18n: { supportedLanguages: { tr }, fallbackLanguage: 'tr', translations: { tr: leftInEnglish } },
  localization: { locales: LANGUAGE_CODES.map((code) => ({ code, label: LANGUAGES_IN_TURKISH[code] })), defaultLocale: MAIN, fallback: false },
  graphQL: { disable: true },
  telemetry: false,
  typescript: { outputFile: path.join(src, 'payload-types.ts') },
});
