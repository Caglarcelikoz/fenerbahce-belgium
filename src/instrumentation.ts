export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && !process.env.VERCEL) (await import('./shared/files/stand-in')).startStandIn();
}
