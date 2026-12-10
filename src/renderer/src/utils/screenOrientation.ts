/**
 * Screen orientation lock for the Android (mobile) build, backed by the
 * @capacitor/screen-orientation native plugin through its runtime global
 * (the renderer never imports the plugin's JS, so desktop bundles don't
 * need it installed). Desktop is a no-op at every entry: there is no
 * Capacitor global, and Electron windows own their size.
 */
import { isMobile } from '@/utils/platform';

type OrientationType =
  | 'portrait'
  | 'landscape'
  | 'portrait-primary'
  | 'portrait-secondary'
  | 'landscape-primary'
  | 'landscape-secondary';

const plugin = ():
  | {
      lock: (options: { orientation: OrientationType }) => Promise<void>;
      unlock: () => Promise<void>;
    }
  | undefined => {
  if (!isMobile) return undefined;
  return (window as any).Capacitor?.Plugins?.ScreenOrientation;
};

/** Lock the screen orientation. Resolves (does nothing) on desktop. */
export const lockOrientation = async (orientation: OrientationType): Promise<void> => {
  try {
    await plugin()?.lock({ orientation });
  } catch (error) {
    // Orientation lock can legitimately fail (e.g. unsupported value on
    // some OEM builds) — the player must not break over it.
    console.warn('lockOrientation failed:', error);
  }
};

/** Release any orientation lock, handing control back to the system. */
export const unlockOrientation = async (): Promise<void> => {
  try {
    await plugin()?.unlock();
  } catch (error) {
    console.warn('unlockOrientation failed:', error);
  }
};
