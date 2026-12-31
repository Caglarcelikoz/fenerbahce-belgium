import { opens } from '@/portal/private/open';

export const GET = opens('identity', (member) => ({ member }));
