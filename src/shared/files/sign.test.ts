import { expect, it } from 'vitest';
import { signedLink } from './sign';

it('signs like the example in the documentation of S3', () => {
  const key = { id: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' };
  const link = signedLink('GET', 'https://examplebucket.s3.amazonaws.com/test.txt', key, 86400, { region: 'us-east-1', now: new Date('2013-05-24T00:00:00Z') });
  expect(new URL(link).searchParams.get('X-Amz-Signature')).toBe('aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
  expect(link).not.toContain(key.secret);
});
