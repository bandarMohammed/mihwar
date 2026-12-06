import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { STUB_USERS } from './../src/requests/stubs/stub-data';

// Uses the temporary stub users and in-memory data (T-203 data, counted by T-204).
// TODO(T-101 · T-001): switch to real sign-in and the real database when they are merged.
const SARA = STUB_USERS[0].userId; // employee: new×1, in_progress×1, closed×1
const KHALID = STUB_USERS[2].userId; // department manager
const NORA = STUB_USERS[3].userId; // top management

describe('Request status report API (e2e) — T-204', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('T-204 AC-219: the employee gets counts of own requests, and "status-report" is not read as a request id', async () => {
    const res = await request(app.getHttpServer())
      .get('/requests/status-report')
      .set('x-stub-user-id', SARA)
      .expect(200);
    expect(res.body.total).toBe(3);
    expect(
      res.body.byStatus.find((s: { status: string }) => s.status === 'closed')
        .count,
    ).toBe(1);
  });

  it('T-204 AC-219: Top Management gets counts of all departments, without any request text', async () => {
    const res = await request(app.getHttpServer())
      .get('/requests/status-report')
      .set('x-stub-user-id', NORA)
      .expect(200);
    expect(res.body.total).toBe(4);
    expect(JSON.stringify(res.body)).not.toContain('الحاسوب');
  });

  it('T-204 AC-219: a Department Manager is refused with 403', () => {
    return request(app.getHttpServer())
      .get('/requests/status-report')
      .set('x-stub-user-id', KHALID)
      .expect(403);
  });

  it('T-204 AC-219: without a signed-in user the answer is 401', () => {
    return request(app.getHttpServer())
      .get('/requests/status-report')
      .expect(401);
  });

  it('T-204 AC-219: from after to answers 400 with code and messageAr', async () => {
    const res = await request(app.getHttpServer())
      .get('/requests/status-report?from=2026-12-01&to=2026-11-01')
      .set('x-stub-user-id', SARA)
      .expect(400);
    expect(res.body.code).toBeDefined();
    expect(res.body.messageAr).toBeDefined();
  });
});
