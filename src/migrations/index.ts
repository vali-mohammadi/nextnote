import * as migration_20260806_223349_initial from './20260806_223349_initial';

export const migrations = [
  {
    up: migration_20260806_223349_initial.up,
    down: migration_20260806_223349_initial.down,
    name: '20260806_223349_initial'
  },
];
