import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/rsvp.mjs';

const url = 'https://wedding-card.example/api/rsvp';
const input = { name: 'Nguyễn Văn An', phone: '0901234567', side: 'Nhà Gái', attend: 'yes', guests: 5 };
const webhook = 'https://script.google.com/macros/s/shared-test/exec';

function request(body = input, overrides = {}) {
  return new Request(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'origin': new URL(url).origin,
      'idempotency-key': 'vercel-test-request-1',
      'x-vercel-forwarded-for': '192.0.2.1',
      ...overrides,
    },
    body: JSON.stringify(body),
  });
}

function mockSheets(t, fetcher) {
  const variables = { GOOGLE_SHEETS_WEBHOOK_URL: webhook, GOOGLE_SHEETS_WEBHOOK_SECRET: 'vercel-test-secret' };
  const original = Object.fromEntries(Object.keys(variables).map(name => [name, process.env[name]]));
  Object.assign(process.env, variables);
  t.after(() => {
    for (const [name, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  t.mock.method(globalThis, 'fetch', fetcher);
}

test('Vercel persists RSVP to the shared sheet and keeps the same ID for retries', async t => {
  const rows = [];
  mockSheets(t, async (endpoint, options) => {
    assert.equal(String(endpoint), webhook);
    const { secret, row } = JSON.parse(options.body);
    assert.equal(secret, 'vercel-test-secret');
    rows.push(row);
    return Response.json({ ok: true, requestId: row[1] });
  });
  const response = await handler.fetch(request());
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(rows[0].slice(2), ['Nguyễn Văn An', '0901234567', 'Nhà Gái', 'Có', '4+', '', 'Thiệp 3D · Số khách đã chọn: 5']);
  assert.equal((await (await handler.fetch(request())).json()).id, result.id);
  assert.equal(rows[1][1], rows[0][1]);
});

test('Vercel requires valid input, same origin and a matching Apps Script acknowledgement', async t => {
  const fetcher = async () => Response.json({ ok: true, requestId: 'wrong-id' });
  mockSheets(t, fetcher);
  assert.equal((await handler.fetch(new Request(url))).status, 405);
  assert.equal((await handler.fetch(request(input, { origin: 'https://elsewhere.example' }))).status, 403);
  assert.equal((await handler.fetch(request({ ...input, phone: '' }))).status, 400);
  assert.equal(globalThis.fetch.mock.callCount(), 0);
  const response = await handler.fetch(request());
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /vercel-test-secret|script\.google\.com/);
});

test('Vercel limits repeated requests from the same IP before writing to Sheets', async t => {
  mockSheets(t, async (_endpoint, options) => Response.json({ ok: true, requestId: JSON.parse(options.body).row[1] }));
  const client = { 'x-vercel-forwarded-for': '192.0.2.2' };
  for (let i = 0; i < 5; i++) {
    assert.equal((await handler.fetch(request(input, client))).status, 200);
  }
  const response = await handler.fetch(request(input, client));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '60');
  assert.equal(globalThis.fetch.mock.callCount(), 5);
});
