import * as migration_20261230_144929_members_and_board_users from './20261230_144929_members_and_board_users';

export const migrations = [
  {
    up: migration_20261230_144929_members_and_board_users.up,
    down: migration_20261230_144929_members_and_board_users.down,
    name: '20261230_144929_members_and_board_users'
  },
];
