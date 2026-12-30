import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// Site and portal never use each other's code. What both need lives in src/shared.
const site = { group: ['@/site/*', '**/site/*', '**/(site)/**'], message: 'Site code: move what is shared to src/shared.' };
const portal = { group: ['@/portal/*', '**/portal/*', '**/(portal)/**'], message: 'Portal code: move what is shared to src/shared.' };
const refuse = (files, ...patterns) => ({ files, rules: { 'no-restricted-imports': ['error', { patterns }] } });

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  refuse(['src/site/**', 'src/app/(site)/**'], portal),
  refuse(['src/portal/**', 'src/app/(portal)/**'], site),
  refuse(['src/shared/**'], site, portal),
  globalIgnores([
    '.next/**', 'next-env.d.ts', 'docs/**', 'prototypes/**', 'playwright-report/**', 'test-results/**',
    'src/migrations/**', 'src/payload-types.ts', 'src/app/(portal)/(cms)/cms/importMap.js', // written by Payload
  ]),
]);
