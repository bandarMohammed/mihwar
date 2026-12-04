import { HttpException } from '@nestjs/common';
import { ApiError, toErrorResponse } from './api-error';

describe('T-002: error answers (AC-005)', () => {
  it('T-002: AC-005 an ApiError keeps its own code and Arabic message', () => {
    const r = toErrorResponse(
      new ApiError(400, 'WEAK_PASSWORD', 'كلمة المرور ضعيفة'),
    );
    expect(r.status).toBe(400);
    expect(r.body).toEqual({
      code: 'WEAK_PASSWORD',
      messageAr: 'كلمة المرور ضعيفة',
    });
  });

  it.each([400, 401, 403, 404, 409])(
    'T-002: AC-005 status %i has an English code and an Arabic message by default',
    (status) => {
      const { body } = toErrorResponse(new ApiError(status));
      expect(body.code).toMatch(/^[A-Z_]+$/);
      expect(body.messageAr).toMatch(/[\u0600-\u06FF]/);
    },
  );

  it('T-002: AC-005 a Nest-style HttpException (404) is answered with code + messageAr', () => {
    const notFound = { getStatus: () => 404 };
    const r = toErrorResponse(notFound);
    expect(r.status).toBe(404);
    expect(r.body.code).toBe('NOT_FOUND');
    expect(r.body.messageAr).toMatch(/[\u0600-\u06FF]/);
  });

  it('T-002: AC-005 an HttpException that already carries code + messageAr keeps them', () => {
    const r = toErrorResponse(
      new HttpException(
        { code: 'REQUEST_NOT_FOUND', messageAr: 'الطلب غير موجود' },
        404,
      ),
    );
    expect(r).toEqual({
      status: 404,
      body: { code: 'REQUEST_NOT_FOUND', messageAr: 'الطلب غير موجود' },
    });
  });

  it('T-002: AC-005 an unknown error becomes 500 and leaks nothing', () => {
    const r = toErrorResponse(
      new Error('SELECT * FROM users failed at db.ts:12'),
    );
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body)).not.toContain('SELECT');
    expect(r.body.code).toBe('INTERNAL_ERROR');
  });
});
