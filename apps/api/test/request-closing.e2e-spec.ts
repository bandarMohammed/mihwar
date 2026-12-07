import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { CLOSING_STUB_REQUESTS } from './../src/request-closing/stubs/closing-stub-data';
import { STUB_USERS } from './../src/requests/stubs/stub-data';

// Uses the temporary stub users (T-203) and the in-memory data of T-205.
// TODO(T-101 · T-001): switch to real sign-in and the real database when they are merged.
const SARA = STUB_USERS[0].userId;
const KHALID = STUB_USERS[2].userId; // department manager
const RESOLVED_OWN = CLOSING_STUB_REQUESTS[0].requestId;
const OTHERS = CLOSING_STUB_REQUESTS[2].requestId;
const IN_PROGRESS = CLOSING_STUB_REQUESTS[3].requestId;

interface CloseBody {
  request: { status: string; priority?: unknown; assignee?: unknown };
  historyItem: { oldStatus: string; newStatus: string; changedBy: string };
}
interface ErrorBody {
  code?: string;
  messageAr?: string;
}

describe('Request closing API (e2e) — T-205', () => {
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

  const close = (id: string, userId?: string, body: object = {}) => {
    const r = request(app.getHttpServer()).post(`/requests/${id}/close`);
    if (userId) r.set('x-stub-user-id', userId);
    return r.send(body);
  };

  it('T-205 AC-235: the employee closes their resolved request', async () => {
    const res = await close(RESOLVED_OWN, SARA, { note: 'تم' }).expect(200);
    const body = res.body as CloseBody;
    expect(body.request.status).toBe('closed');
    expect(body.historyItem.oldStatus).toBe('resolved');
    expect(body.historyItem.newStatus).toBe('closed');
    expect(body.request.priority).toBeUndefined();
    expect(body.request.assignee).toBeUndefined();
  });

  it('T-205 AC-235: a second close answers 409 with code and messageAr', async () => {
    await close(RESOLVED_OWN, SARA).expect(200);
    const res = await close(RESOLVED_OWN, SARA).expect(409);
    const body = res.body as ErrorBody;
    expect(body.code).toBe('REQUEST_NOT_RESOLVED');
    expect(body.messageAr).toBeTruthy();
  });

  it('T-205 AC-235: a request in progress answers 409', async () => {
    await close(IN_PROGRESS, SARA).expect(409);
  });

  it("T-205 AC-235: another employee's request answers 403", async () => {
    await close(OTHERS, SARA).expect(403);
  });

  it('T-205 AC-235: a department manager answers 403, no sign-in answers 401', async () => {
    await close(RESOLVED_OWN, KHALID).expect(403);
    await close(RESOLVED_OWN).expect(401);
  });

  it('T-205 AC-235: a malformed id answers 400', async () => {
    await close('not-a-uuid', SARA).expect(400);
  });
});
