import type { Facts } from './labels';

// What every source shares: its answer is checked piece by piece, and anything unexpected refuses the answer as a whole.

export type Found = Facts & { externalId: string };

export type Json = Record<string, unknown>;
class Unexpected extends Error {}
export const refuse = (what: string): never => { throw new Unexpected(what); };
export const object = (value: unknown, what: string) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : refuse(what));
export const list = (value: unknown, what: string) => (Array.isArray(value) ? (value as unknown[]) : refuse(what));
export const text = (value: unknown, what: string) => (typeof value === 'string' && value.trim() && value.length <= 200 ? value.trim() : refuse(what));
export const whole = (value: unknown, what: string) => (Number.isInteger(value) ? (value as number) : refuse(what));

/** Null, with the reason in the log, for an answer that is not what we know. */
export function checked<Result>(source: string, read: () => Result): Result | null {
  try {
    return read();
  } catch (error) {
    if (!(error instanceof Unexpected)) throw error;
    console.error(`The answer of ${source} is refused: ${error.message}.`);
    return null;
  }
}
