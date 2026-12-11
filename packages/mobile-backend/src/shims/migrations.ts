import migrate331 from '@main/services/DbService/migrations/migrate-3_3_1';
import migrate332 from '@main/services/DbService/migrations/migrate-3_3_2';
import migrate334 from '@main/services/DbService/migrations/migrate-3_3_4';
import migrate335 from '@main/services/DbService/migrations/migrate-3_3_5';
import migrate337 from '@main/services/DbService/migrations/migrate-3_3_7';
import migrate338 from '@main/services/DbService/migrations/migrate-3_3_8';
import migrate339 from '@main/services/DbService/migrations/migrate-3_3_9';
import migrate3310 from '@main/services/DbService/migrations/migrate-3_3_10';
import migrate340 from '@main/services/DbService/migrations/migrate-3_4_0';
import migrate341 from '@main/services/DbService/migrations/migrate-3_4_1';
import migrate344 from '@main/services/DbService/migrations/migrate-3_4_4';
import migrate347 from '@main/services/DbService/migrations/migrate-3_4_7';
import migrate348 from '@main/services/DbService/migrations/migrate-3_4_8';
import type { IMigrations } from '@shared/types/db';

/**
 * Mobile shim for src/main/services/DbService/migrations/index.ts.
 *
 * esbuild has no import.meta.glob, so the eager glob over
 * './migrate-*.ts' becomes this explicit list. Keep it in the same
 * order as the desktop's semver-sorted filenames — when the desktop
 * adds a migration, add it here too.
 */
export const migrations: IMigrations = [
  { version: '3.3.1', migrate: migrate331 },
  { version: '3.3.2', migrate: migrate332 },
  { version: '3.3.4', migrate: migrate334 },
  { version: '3.3.5', migrate: migrate335 },
  { version: '3.3.7', migrate: migrate337 },
  { version: '3.3.8', migrate: migrate338 },
  { version: '3.3.9', migrate: migrate339 },
  { version: '3.3.10', migrate: migrate3310 },
  { version: '3.4.0', migrate: migrate340 },
  { version: '3.4.1', migrate: migrate341 },
  { version: '3.4.4', migrate: migrate344 },
  { version: '3.4.7', migrate: migrate347 },
  { version: '3.4.8', migrate: migrate348 },
];

export const initMigrate = migrations[0];
export const updateMigrate = migrations.slice(1);
export const latestVersion = migrations.at(-1)!.version;

export default migrations;
