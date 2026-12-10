import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { IClient, IConfig, IOrm } from '@shared/types/db';
import { drizzle } from 'drizzle-orm/node-sqlite';

/**
 * Mobile shim for src/main/services/DbService/driver.ts.
 *
 * The desktop driver is libsql; Android runs the node:sqlite driver of
 * drizzle (validated end-to-end in the M0 matrix). DbService, migrations
 * and CRUD stay untouched — they only see a drizzle instance.
 */
export const createDbClient = (config: IConfig): IClient => {
  const filePath = (config.url ?? '').replace(/^file:/, '');
  mkdirSync(dirname(filePath), { recursive: true });
  return new DatabaseSync(filePath) as unknown as IClient;
};

export const createDbOrm = (client: IClient): IOrm =>
  // No `schema` option: drizzle 1.0-rc dropped it (moved to `relations`)
  // and the desktop CRUD never uses the `orm.query.*` API anyway — every
  // query receives its tables explicitly.
  drizzle({ client: client as unknown as DatabaseSync }) as unknown as IOrm;
