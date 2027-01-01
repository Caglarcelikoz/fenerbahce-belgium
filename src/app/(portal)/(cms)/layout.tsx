import '@payloadcms/next/css';
import config from '@payload-config';
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import type { ServerFunctionClient } from 'payload';
import { portalOnly } from '@/portal/portal-only';
import '@/portal/cms/cms.css';
import { importMap } from './cms/importMap';

const serverFunction: ServerFunctionClient = async (args) => {
  'use server';
  await portalOnly();
  return handleServerFunctions({ ...args, config, importMap });
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
      {children}
    </RootLayout>
  );
}
