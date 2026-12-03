import * as migration_20261203_074723_baseline from './20261203_074723_baseline';

export const migrations = [
  {
    up: migration_20261203_074723_baseline.up,
    down: migration_20261203_074723_baseline.down,
    name: '20261203_074723_baseline'
  },
];
