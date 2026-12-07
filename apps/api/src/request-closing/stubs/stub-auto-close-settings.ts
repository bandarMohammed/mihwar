import type { AutoCloseSettings } from '../auto-close-settings';

/**
 * Temporary: always 3 (the proposed value, docs/glossary.md).
 * TODO(T-105): replace with the real system-settings reader when T-105 is merged.
 */
export class StubAutoCloseSettings implements AutoCloseSettings {
  constructor(private days = 3) {}

  getAutoCloseDays(): Promise<number> {
    return Promise.resolve(this.days);
  }

  /** For tests: change the "setting" without touching code. */
  set(days: number): void {
    this.days = days;
  }
}
