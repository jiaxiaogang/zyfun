import type { IOrm, ISchemas } from '@shared/types/db';
import { sql } from 'drizzle-orm';

const migrate = async (orm: IOrm, _schemas: ISchemas): Promise<void> => {
  /**
   * Default film search scope changed from "current site" to "all sites".
   * Rows seeded by earlier versions still hold 'site' — flip them so the
   * new default takes effect on existing installs (fresh installs are
   * seeded with 'all' directly). Users can still re-select in settings.
   */
  await orm.run(sql`
    UPDATE tbl_setting
    SET value = json_set(value, '$.data.searchMode', 'all')
    WHERE key = 'site' AND json_extract(value, '$.data.searchMode') = 'site';
  `);
};

export default migrate;
