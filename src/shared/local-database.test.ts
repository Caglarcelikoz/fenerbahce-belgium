import { expect, it } from 'vitest';
import { isLocalDatabase } from './local-database';

it.each(['postgres://a:b@127.0.0.1:5434/x', 'postgres://a:b@localhost/x'])('accepts %s', (url) => expect(isLocalDatabase(url)).toBe(true));

it.each(['postgres://a:b@db.example.com/x', 'postgres://localhost:b@db.example.com/x', 'postgres://a:b@localhost.example.com/x', '', 'localhost'])(
  'refuses %s', (url) => expect(isLocalDatabase(url)).toBe(false),
);
