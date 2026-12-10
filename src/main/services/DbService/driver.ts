import { createClient } from '@libsql/client';
import type { IClient, IConfig, IOrm } from '@shared/types/db';
import { drizzle } from 'drizzle-orm/libsql';

import { schemas } from './schemas';

/**
 * Database driver wiring for the desktop build (libsql).
 *
 * The Android port aliases this module with a node:sqlite backed
 * implementation of the same two functions — DbService itself stays
 * driver-agnostic and keeps running the shared migrations and CRUD.
 */
export const createDbClient = (config: IConfig): IClient => createClient(config);

export const createDbOrm = (client: IClient): IOrm => drizzle({ client, schema: schemas });
