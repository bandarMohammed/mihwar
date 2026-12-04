// T-002 · AC-005: every 4xx answer carries `code` (English) and `messageAr` (Arabic).

export interface ErrorBody {
  code: string;
  messageAr: string;
}

/** Default code + Arabic message per status (api.md §5.0 "Common errors"). */
export const DEFAULT_ERRORS: Record<number, ErrorBody> = {
  400: { code: 'VALIDATION_ERROR', messageAr: 'حقل ناقص أو غير صحيح' },
  401: { code: 'UNAUTHENTICATED', messageAr: 'غير مسجّل الدخول' },
  403: { code: 'FORBIDDEN', messageAr: 'لا توجد صلاحية' },
  404: { code: 'NOT_FOUND', messageAr: 'غير موجود' },
  409: { code: 'CONFLICT', messageAr: 'تعارض مع حالة البيانات' },
  500: { code: 'INTERNAL_ERROR', messageAr: 'خطأ في الخادم' },
};

const GENERIC_4XX: ErrorBody = {
  code: 'REQUEST_ERROR',
  messageAr: 'طلب غير صحيح',
};

/** Throw this from any operation. Other tasks pass their own code, e.g. WEAK_PASSWORD. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly messageAr: string;

  constructor(status: number, code?: string, messageAr?: string) {
    const fallback = DEFAULT_ERRORS[status] ?? GENERIC_4XX;
    super(code ?? fallback.code);
    this.status = status;
    this.code = code ?? fallback.code;
    this.messageAr = messageAr ?? fallback.messageAr;
  }
}

function isErrorBody(value: unknown): value is ErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.code === 'string' && typeof v.messageAr === 'string';
}

/**
 * Turns anything that was thrown into `{ status, body }`.
 * Unknown errors become 500 and never leak their message or stack to the client.
 */
export function toErrorResponse(exception: unknown): {
  status: number;
  body: ErrorBody;
} {
  if (exception instanceof ApiError) {
    return {
      status: exception.status,
      body: { code: exception.code, messageAr: exception.messageAr },
    };
  }
  // Nest's HttpException (e.g. NotFoundException, body-parser 400) — detected without importing Nest.
  const maybeHttp = exception as {
    getStatus?: () => number;
    getResponse?: () => unknown;
  } | null;
  if (maybeHttp && typeof maybeHttp.getStatus === 'function') {
    const status = maybeHttp.getStatus();
    if (status >= 400 && status < 500) {
      // An HttpException that already carries { code, messageAr } keeps them
      // (for example the operation-specific errors of T-203).
      const own =
        typeof maybeHttp.getResponse === 'function'
          ? maybeHttp.getResponse()
          : undefined;
      if (isErrorBody(own)) {
        return { status, body: { code: own.code, messageAr: own.messageAr } };
      }
      return { status, body: DEFAULT_ERRORS[status] ?? GENERIC_4XX };
    }
  }
  return { status: 500, body: DEFAULT_ERRORS[500] };
}
