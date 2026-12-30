import type { Access } from 'payload';

/** Any signed-in Board User. Roles per area follow in FB-03. */
export const boardUsersOnly: Access = ({ req }) => req.user?.collection === 'board-users';
