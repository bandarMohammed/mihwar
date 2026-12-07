/**
 * Reads the setting `auto_close_days` (docs/glossary.md: 3, closes the request
 * automatically). It is read on every run, so changing the setting changes the
 * duration without any code change (AC-236 · NFR-23).
 *
 * TODO(T-105): replace the stub with the real system-settings reader when T-105 is merged.
 */
export interface AutoCloseSettings {
  getAutoCloseDays(): Promise<number>;
}

export const AUTO_CLOSE_SETTINGS = Symbol('AUTO_CLOSE_SETTINGS');
