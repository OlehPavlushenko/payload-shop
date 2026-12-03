import * as migration_20261203_074723_baseline from './20261203_074723_baseline';
import * as migration_20261203_075323_email_verification from './20261203_075323_email_verification';

export const migrations = [
  {
    up: migration_20261203_074723_baseline.up,
    down: migration_20261203_074723_baseline.down,
    name: '20261203_074723_baseline',
  },
  {
    up: migration_20261203_075323_email_verification.up,
    down: migration_20261203_075323_email_verification.down,
    name: '20261203_075323_email_verification'
  },
];
