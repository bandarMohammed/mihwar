import { Controller, Get, INestApplication, Query } from '@nestjs/common';
import type { ErrorBody } from './../src/common/api-error';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { ApiError } from './../src/common/api-error';
import { parseDateRange } from './../src/common/date-range';
import { paginated, parsePagination } from './../src/common/pagination';

// A throw-away controller that behaves like a real `list…` operation (not part of the app).
@Controller('t002')
class T002TestController {
  @Get('list')
  list(@Query() q: Record<string, string>) {
    const { page, pageSize } = parsePagination(q);
    parseDateRange(q);
    return paginated([], 0, page, pageSize);
  }

  @Get('conflict')
  conflict(): never {
    throw new ApiError(409);
  }

  @Get('boom')
  boom(): never {
    throw new Error('secret internal detail');
  }
}

describe('T-002: shared API rules (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [T002TestController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('T-002: AC-005 an unknown route answers 404 with code and messageAr', async () => {
    const res = await request(app.getHttpServer())
      .get('/no-such-route')
      .expect(404);
    expect((res.body as ErrorBody).code).toBe('NOT_FOUND');
    expect((res.body as ErrorBody).messageAr).toMatch(/[\u0600-\u06FF]/);
  });

  it('T-002: AC-005 a 409 carries code and messageAr', async () => {
    const res = await request(app.getHttpServer())
      .get('/t002/conflict')
      .expect(409);
    expect(res.body).toEqual({
      code: 'CONFLICT',
      messageAr: 'تعارض مع حالة البيانات',
    });
  });

  it('T-002: AC-005 a crash answers 500 without leaking details', async () => {
    const res = await request(app.getHttpServer())
      .get('/t002/boom')
      .expect(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });

  it('T-002: AC-006 an empty list is 200 with items, total, page and pageSize', async () => {
    const res = await request(app.getHttpServer())
      .get('/t002/list')
      .expect(200);
    expect(res.body).toEqual({ items: [], total: 0, page: 1, pageSize: 20 });
  });

  it('T-002: AC-006 pageSize=101 and page=0 return 400 with code and messageAr', async () => {
    for (const qs of ['pageSize=101', 'page=0']) {
      const res = await request(app.getHttpServer())
        .get(`/t002/list?${qs}`)
        .expect(400);
      expect((res.body as ErrorBody).code).toBe('VALIDATION_ERROR');
      expect((res.body as ErrorBody).messageAr).toMatch(/[\u0600-\u06FF]/);
    }
  });

  it('T-002: AC-007 from after to returns 400; a bad date returns 400', async () => {
    await request(app.getHttpServer())
      .get('/t002/list?from=2026-12-10&to=2026-12-01')
      .expect(400);
    await request(app.getHttpServer())
      .get('/t002/list?from=not-a-date')
      .expect(400);
    await request(app.getHttpServer())
      .get('/t002/list?from=2026-12-01&to=2026-12-10')
      .expect(200);
  });
});
