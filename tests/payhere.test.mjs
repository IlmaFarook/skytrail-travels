// Checks the PayHere side of the payment code. It starts its own server with PayHere switched
// on (with made-up sandbox keys) and its own empty database, so it needs no PayHere account.
// The signature rules are the ones in PayHere's checkout documentation; whether PayHere itself
// accepts them has to be tried in its sandbox with real keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = '3104';
const BASE = `http://localhost:${PORT}`;
const MERCHANT = '1200000';
const SECRET = 'made-up-sandbox-secret';
const db = join(tmpdir(), 'skytrail-payhere-test.db');
const md5 = (text) => createHash('md5').update(text).digest('hex').toUpperCase();

const clean = () => { for (const suffix of ['', '-shm', '-wal']) rmSync(db + suffix, { force: true }); };
clean();
const server = spawn('php', ['-S', `localhost:${PORT}`, '-t', 'public', 'router.php'], {
  stdio: 'ignore', detached: true,
  env: { ...process.env, SKYTRAIL_DB: db, SKYTRAIL_NO_BACKUP: '1', PHP_CLI_SERVER_WORKERS: '4',
    PAYMENT_PROVIDER: 'payhere', PAYHERE_MERCHANT_ID: MERCHANT, PAYHERE_MERCHANT_SECRET: SECRET },
});
test.after(() => { try { process.kill(-server.pid); } catch { /* already stopped */ } clean(); });

let cookie = '';
async function call(method, path, data) {
  const res = await fetch(BASE + path, {
    method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

test.before(async () => {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${BASE}/api/config`)).ok) break; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 250));
  }
  await call('POST', '/api/auth/login', { email: 'customer@example.com', password: 'Customer@123' });
});

test('PayHere checkout: a signed form for the sandbox, with the amount taken from the booking', async () => {
  const date = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const booking = await call('POST', '/api/bookings', { package_id: 1, full_name: 'Test Traveller', email: 'customer@example.com',
    phone: '+94771234567', travel_date: date, travellers: 2 });
  const price = (await call('GET', '/api/packages/1')).json.price;
  const res = await call('POST', '/api/payments', { booking_id: booking.json.id, amount: 5 });
  assert.equal(res.status, 201);

  const { method, url, fields } = res.json.checkout;
  assert.equal(method, 'POST');
  assert.equal(url, 'https://sandbox.payhere.lk/pay/checkout');
  assert.equal(fields.merchant_id, MERCHANT);
  assert.equal(fields.order_id, res.json.reference);
  assert.equal(fields.amount, `${(price * 2).toFixed(2)}`);
  assert.equal(fields.currency, 'LKR');
  assert.equal(fields.hash, md5(MERCHANT + fields.order_id + fields.amount + 'LKR' + md5(SECRET)));
  assert.equal(fields.notify_url, `${BASE}/api/payments/notify/payhere`);
  assert.ok(fields.return_url.endsWith(`/payment/result/${res.json.reference}`));
  assert.ok(!JSON.stringify(res.json).includes(SECRET), 'the secret never leaves the server');
});

test('PayHere notification: only a correct md5sig counts', async () => {
  const mine = (await call('GET', '/api/bookings/mine')).json[0];
  const open = await call('POST', '/api/payments', { booking_id: mine.id });
  const { order_id: id, amount } = open.json.checkout.fields;
  const message = (status, extra = {}) => {
    const m = { merchant_id: MERCHANT, order_id: id, payment_id: '320032', payhere_amount: amount, payhere_currency: 'LKR',
      status_code: status, method: 'VISA', card_no: 'XXXXXXXXXXXX1234', status_message: 'Successfully completed the payment.', ...extra };
    m.md5sig = md5(m.merchant_id + m.order_id + m.payhere_amount + m.payhere_currency + m.status_code + md5(SECRET));
    return m;
  };
  const send = (m) => fetch(`${BASE}/api/payments/notify/payhere`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(m),
  });
  const status = async () => (await call('GET', `/api/payments/${id}`)).json;

  assert.equal((await send({ ...message('2'), md5sig: 'ABC' })).status, 400);
  assert.equal((await send({ ...message('2'), payhere_amount: '1.00' })).status, 400, 'a changed amount breaks the signature');
  assert.equal((await send(message('2', { merchant_id: '999' }))).status, 400, 'another merchant is refused');
  assert.equal((await status()).status, 'Created');

  assert.equal((await send(message('0'))).status, 200); // still pending at PayHere, so nothing changes
  assert.equal((await status()).status, 'Created');
  assert.equal((await send(message('2'))).status, 200);
  const paid = await status();
  assert.deepEqual([paid.status, paid.cardBrand, paid.cardLast4], ['Paid', 'VISA', '1234']);
  assert.equal((await send(message('-2'))).status, 200);
  assert.equal((await status()).status, 'Paid', 'a later failure cannot undo a payment');
});

test('with PayHere on, pages may post forms to its sandbox, and the test gateway is closed', async () => {
  const page = await fetch(`${BASE}/`);
  assert.match(page.headers.get('content-security-policy'), /form-action 'self' https:\/\/sandbox\.payhere\.lk/);
  assert.equal((await fetch(`${BASE}/test-gateway/PAY0000-AAAAAA`)).status, 404);
  assert.equal((await call('GET', '/api/config')).json.paymentTestMode, false);
});
