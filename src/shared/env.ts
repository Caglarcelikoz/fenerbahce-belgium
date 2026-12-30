function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Copy .env.example to .env.local, or run pnpm dev.`);
  return value;
}

export const env = {
  get siteUrl() { return required('SITE_URL'); },
  get portalUrl() { return required('PORTAL_URL'); },
  get databaseUrl() { return required('DATABASE_URL'); },
  get payloadSecret() { return required('PAYLOAD_SECRET'); },
};
