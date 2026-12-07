import type { SystemLogEntry, SystemLogWriter } from '../system-log-writer';

/**
 * Temporary: keeps the log rows in memory.
 * TODO(T-001): replace with the writer for the table `system_logs` when T-001 is merged.
 */
export class InMemorySystemLogWriter implements SystemLogWriter {
  readonly entries: (SystemLogEntry & { loggedAt: Date })[] = [];

  record(entry: SystemLogEntry): Promise<void> {
    this.entries.push({ ...entry, loggedAt: new Date() });
    return Promise.resolve();
  }
}
