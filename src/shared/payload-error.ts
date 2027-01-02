type Name = 'AuthenticationError' | 'LockedAuth' | 'ValidationError';

/**
 * By name, never with `instanceof`: a build holds Payload twice, once for the pages and once for the API.
 * They share one running Payload, so its errors can come from the other copy and then belong to another class.
 */
export const isPayloadError = (error: unknown, ...names: Name[]) => error instanceof Error && names.some((name) => name === error.name);
