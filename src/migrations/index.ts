import * as migration_20261203_074723_baseline from './20261203_074723_baseline';
import * as migration_20261203_075323_email_verification from './20261203_075323_email_verification';
import * as migration_20261203_080344_wheel_personal_codes from './20261203_080344_wheel_personal_codes';

export const migrations = [
  {
    up: migration_20261203_074723_baseline.up,
    down: migration_20261203_074723_baseline.down,
    name: '20261203_074723_baseline',
  },
  {
    up: migration_20261203_075323_email_verification.up,
    down: migration_20261203_075323_email_verification.down,
    name: '20261203_075323_email_verification',
  },
  {
    up: migration_20261203_080344_wheel_personal_codes.up,
    down: migration_20261203_080344_wheel_personal_codes.down,
    name: '20261203_080344_wheel_personal_codes'
  },
];
