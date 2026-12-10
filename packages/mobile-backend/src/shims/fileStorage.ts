import { loggerService } from '@logger';
import { clearDir, ensureDir } from '@main/utils/file';
import { APP_REQUIRE_PATH, APP_TEMP_PATH } from '@main/utils/path';
import { LOG_MODULE } from '@shared/config/logger';

/**
 * Mobile shim for src/main/services/FileStorage.ts.
 *
 * Pure-fs implementation: initRequireDir/clear/clearTemp/clearTempCache
 * behave exactly like the desktop ones. Electron dialog/shell features
 * (native pickers, opening files externally) throw NOT_SUPPORTED — the
 * mobile UI replaces them with native bridges in a later milestone.
 * WebView cache clearing is a no-op here; the Capacitor shell owns the
 * WebView and clears its cache natively.
 */
const logger = loggerService.withContext(LOG_MODULE.FILE_STORAGE);

const NOT_SUPPORTED = 'not supported on mobile — use the native bridge instead';

class FileStorage {
  private static instance: FileStorage;
  private requireDir = APP_REQUIRE_PATH;

  constructor() {}

  public static getInstance(): FileStorage {
    if (!FileStorage.instance) {
      FileStorage.instance = new FileStorage();
    }
    return FileStorage.instance;
  }

  public initRequireDir = async (): Promise<void> => {
    try {
      for (const dir of this.requireDir) {
        await ensureDir(dir);
      }
    } catch (error) {
      logger.error('Failed to initialize storage:', error as Error);
      throw error;
    }
  };

  public clear = async (): Promise<void> => {
    try {
      for (const dir of this.requireDir) {
        await clearDir(dir);
      }
      await this.initRequireDir();
    } catch (error) {
      logger.error('Failed to clear storage:', error as Error);
      throw error;
    }
  };

  public clearTemp = async (): Promise<void> => {
    await clearDir(APP_TEMP_PATH);
  };

  public clearCache = async (): Promise<void> => {
    logger.info('clearCache skipped: WebView cache is owned by the Capacitor shell');
  };

  public clearTempCache = async (): Promise<void> => {
    await this.clearTemp();
  };

  public selectFileDialog = async (): Promise<string[]> => {
    throw new Error(`selectFileDialog ${NOT_SUPPORTED}`);
  };

  public selectFolderDialog = async (): Promise<string[]> => {
    throw new Error(`selectFolderDialog ${NOT_SUPPORTED}`);
  };

  public saveFileDialog = async (): Promise<string> => {
    throw new Error(`saveFileDialog ${NOT_SUPPORTED}`);
  };

  public selectFileRead = async (): Promise<{ path: string | null; content: string | null }> => {
    throw new Error(`selectFileRead ${NOT_SUPPORTED}`);
  };

  public selectFolderWrite = async (): Promise<{ path: string | null; status: boolean }> => {
    throw new Error(`selectFolderWrite ${NOT_SUPPORTED}`);
  };

  public openPath = async (): Promise<void> => {
    throw new Error(`openPath ${NOT_SUPPORTED}`);
  };
}

export const fileStorage = FileStorage.getInstance();
