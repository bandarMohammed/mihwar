/**
 * Writes one row to `system_logs` (FR-38, NFR-22): `user_id` is null for system actions.
 * `details` carries no secrets and no request text (NFR-05).
 *
 * TODO(T-001): replace the stub with the real writer (table `system_logs`) when T-001 is merged.
 */
export interface SystemLogEntry {
  userId: string | null;
  action: string;
  details: string;
}

export interface SystemLogWriter {
  record(entry: SystemLogEntry): Promise<void>;
}

export const SYSTEM_LOG_WRITER = Symbol('SYSTEM_LOG_WRITER');

// ⚠️ OPEN QUESTION: the names of `action` are approved later in glossary.md (Q-4605).
// Proposed here, in the same snake_case style as the other proposed names:
export const ACTION_REQUEST_CLOSED = 'request_closed';
export const ACTION_REQUEST_AUTO_CLOSED = 'request_auto_closed';
