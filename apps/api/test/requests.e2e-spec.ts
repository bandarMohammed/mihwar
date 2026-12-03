import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { STUB_REQUESTS, STUB_USERS } from './../src/requests/stubs/stub-data';

// Uses the temporary stub users and in-memory data of T-203.
// TODO(T-101 · T-001): switch to real sign-in and the real database when they are merged.
const SARA = STUB_USERS[0].userId;
const KHALID = STUB_USERS[2].userId;
const OTHERS_REQUEST = STUB_REQUESTS[3].requestId; // belongs to Omar
const SARAS_REQUEST = STUB_REQUESTS[1].requestId; // has priority, assignee, aiDecision

// Shapes of the response bodies, so the tests read typed values instead of `any`.
interface ListBody {
  items: { requestId: string; createdAt: string }[];
  total: number;
}
interface ErrorBody {
  code?: string;
  messageAr?: string;
}
interface RequestBody {
  requestId: string;
  documents: unknown[];
  priority?: unknown;
  assignee?: unknown;
  aiDecision?: unknown;
}
interface HistoryBody {
  items: { newStatus: string; changedBy: string }[];
}

describe('Requests API (e2e) — T-203', () => {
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

  it('T-203 AC-213: GET /requests/mine returns only my requests, newest first', async () => {
    const res = await request(app.getHttpServer())
      .get('/requests/mine')
      .set('x-stub-user-id', SARA)
      .expect(200);
    const body = res.body as ListBody;
    const ids = body.items.map((i) => i.requestId);
    expect(ids).not.toContain(OTHERS_REQUEST);
    expect(body.total).toBe(3);
    const dates = body.items.map((i) => i.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('T-203 AC-213: an unknown status filter answers 400 with code and messageAr', async () => {
    const res = await request(app.getHttpServer())
      .get('/requests/mine?status=done')
      .set('x-stub-user-id', SARA)
      .expect(400);
    const body = res.body as ErrorBody;
    expect(body.code).toBeDefined();
    expect(body.messageAr).toBeDefined();
  });

  it('T-203 AC-214: GET /requests/:id returns my request with documents[]', async () => {
    const res = await request(app.getHttpServer())
      .get(`/requests/${SARAS_REQUEST}`)
      .set('x-stub-user-id', SARA)
      .expect(200);
    const body = res.body as RequestBody;
    expect(body.requestId).toBe(SARAS_REQUEST);
    expect(body.documents).toHaveLength(1);
  });

  it('T-203 AC-214: another employee request answers 404 and leaks nothing', async () => {
    const res = await request(app.getHttpServer())
      .get(`/requests/${OTHERS_REQUEST}`)
      .set('x-stub-user-id', SARA)
      .expect(404);
    expect(JSON.stringify(res.body)).not.toContain('لا يجب أن تراه');
  });

  it('T-203 AC-214: without a signed-in user the answer is 401', () => {
    return request(app.getHttpServer()).get('/requests/mine').expect(401);
  });

  it('T-203 AC-214: a Department Manager account is refused with 403 (permissions on the server)', () => {
    return request(app.getHttpServer())
      .get(`/requests/${SARAS_REQUEST}`)
      .set('x-stub-user-id', KHALID)
      .expect(403);
  });

  it('T-203 AC-215: the response has no priority, assignee or aiDecision', async () => {
    const res = await request(app.getHttpServer())
      .get(`/requests/${SARAS_REQUEST}`)
      .set('x-stub-user-id', SARA)
      .expect(200);
    const body = res.body as RequestBody;
    expect(body.priority).toBeUndefined();
    expect(body.assignee).toBeUndefined();
    expect(body.aiDecision).toBeUndefined();
  });

  it('T-203 AC-216: GET /requests/:id/history lists the status changes, oldest first', async () => {
    const res = await request(app.getHttpServer())
      .get(`/requests/${SARAS_REQUEST}/history`)
      .set('x-stub-user-id', SARA)
      .expect(200);
    const body = res.body as HistoryBody;
    expect(body.items.map((i) => i.newStatus)).toEqual(['new', 'in_progress']);
    expect(body.items[0].changedBy).toBe('النظام');
  });

  it('T-203 AC-217: a request cannot be deleted — there is no delete route', () => {
    return request(app.getHttpServer())
      .delete(`/requests/${SARAS_REQUEST}`)
      .set('x-stub-user-id', SARA)
      .expect(404);
  });
});
