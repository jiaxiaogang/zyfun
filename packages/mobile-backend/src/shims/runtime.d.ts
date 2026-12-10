/**
 * Ambient runtime declarations for the mobile graph.
 *
 * The desktop graph gets these for free from the real `electron` types
 * (its d.ts references the DOM lib and augments NodeJS.Process); the
 * mobile electron stub doesn't, so we mirror just that ambient surface
 * here. Values are compile-time only:
 * - `process.resourcesPath` is undefined in plain Node — desktop-only
 *   code paths that use it (downBinary's ELECTRON_RUN_AS_NODE spawn)
 *   are never exercised on the mobile runtime (ffmpeg/binary download
 *   land in M3 with a native decision).
 */
/// <reference lib="dom" />

declare namespace NodeJS {
  interface Process {
    readonly resourcesPath: string;
  }
}

interface ImportMetaEnv {
  // Mirrors vite/client: arbitrary VITE_* keys are `any` — the desktop
  // declares none of them explicitly (its `.env` values are all strings
  // at runtime). Do NOT add explicit VITE_* members: an explicit member
  // beats the index signature and would retype `env.ts` exports.
  [key: string]: any;
  VITE_MAIN_BUNDLE_ID: string;
}
