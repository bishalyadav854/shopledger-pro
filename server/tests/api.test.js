// Integration tests against a real MongoDB.
// Run with:  TEST_MONGO_URI=mongodb://127.0.0.1:27017/shopledger_test npm test
import test from 'node:test';
import assert from 'node:assert/strict';

const URI = process.env.TEST_MONGO_URI;
const skip = URI ? false : 'Set TEST_MONGO_URI to run the MongoDB integration tests';

if (URI) {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGO_URI: URI,
    JWT_ACCESS_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
    RATE_LIMIT_MAX: '100000',
    PLATFORM_ADMIN_EMAILS: 'boss@example.com',
    ESEWA_ENV: 'test',
    KHALTI_ENV: 'sandbox',
    KHALTI_SECRET_KEY: 'test_secret_key_x',
    BANK_ACCOUNT_NUMBER: '0011223344',
    CLIENT_URL: 'http://localhost:5173',
  });
}

let base;
let server;
let mongoose;
let esewa;
const realFetch = globalThis.fetch;
const khaltiOrders = new Map();

const api = async (method, path, { token, body } = {}) => {
  const res = await realFetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
};

const register = async (email) => {
  const r = await api('POST', '/auth/register', { body: { name: 'Owner', email, password: 'secret12', shopName: 'Test Shop' } });
  assert.equal(r.status, 201, JSON.stringify(r));
  return { token: r.data.accessToken };
};

test.before(async () => {
  if (!URI) return;
  ({ default: mongoose } = await import('mongoose'));
  await mongoose.connect(URI);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  const { connectDB } = await import('../src/config/db.js');
  await connectDB();
  // Make sure indexes exist before concurrent tests rely on them.
  await mongoose.syncIndexes?.();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  esewa = await import('../src/services/gateways/esewa.js');
  const { default: app } = await import('../src/app.js');
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;

  // Fake the two payment gateways; everything else uses real fetch.
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.startsWith(base)) return realFetch(url, init);
    const json = (data) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes('/api/epay/transaction/status/')) {
      const q = new URL(u).searchParams;
      return json({ status: 'COMPLETE', total_amount: Number(q.get('total_amount')), transaction_uuid: q.get('transaction_uuid'), ref_id: 'REF123' });
    }
    if (u.endsWith('/epayment/initiate/')) {
      const body = JSON.parse(init.body);
      assert.equal(init.headers.Authorization, 'key test_secret_key_x');
      khaltiOrders.set('PIDX1', body.amount);
      return json({ pidx: 'PIDX1', payment_url: 'https://dev.khalti.com/?pidx=PIDX1' });
    }
    if (u.endsWith('/epayment/lookup/')) {
      return json({ pidx: 'PIDX1', status: 'Completed', total_amount: khaltiOrders.get('PIDX1'), transaction_id: 'KT1' });
    }
    return realFetch(url, init);
  };
});

test.after(async () => {
  globalThis.fetch = realFetch;
  if (server) server.close();
  if (mongoose) await mongoose.disconnect();
});

test('products, barcode, stock and invoices', { skip }, async () => {
  const { token: A } = await register('a@example.com');
  const { token: B } = await register('b@example.com');

  const p1 = await api('POST', '/products', { token: A, body: { name: 'Rice 5kg', barcode: '012345678905', sellingPrice: 850, costPrice: 700, quantity: 5 } });
  assert.equal(p1.status, 201, JSON.stringify(p1));
  const scan = await api('GET', '/products/barcode/012345678905', { token: A });
  assert.equal(scan.data.sellingPrice, 850);
  assert.equal((await api('GET', '/products/barcode/12345678905', { token: A })).status, 404);
  const scanUpc = await api('GET', '/products/barcode/12345678905', { token: A });
  assert.equal(scanUpc.status, 404); // 11 digits are not a UPC-A variant

  // 12-digit variant of a stored 13-digit code resolves.
  const p2 = await api('POST', '/products', { token: A, body: { name: 'Tea', barcode: '0123456789012', sellingPrice: 20, quantity: 9 } });
  assert.equal((await api('GET', '/products/barcode/123456789012', { token: A })).data.name, 'Tea');
  assert.ok(p2.data._id);

  // Walk-in, paid in full (browser total is one cent off): accepted.
  const inv = await api('POST', '/invoices', { token: A, body: { items: [{ product: p1.data._id, name: 'Rice 5kg', quantity: 2, price: 850 }], taxPercent: 13, paidAmount: 1921.01 } });
  assert.equal(inv.status, 201, JSON.stringify(inv));
  assert.equal(inv.data.grandTotal, 1921);
  assert.equal(inv.data.paidAmount, 1921);
  assert.equal(inv.data.status, 'paid');
  assert.equal((await api('GET', `/products/${p1.data._id}`, { token: A })).data.quantity, 3);

  // Not enough stock: refused, and the free bill is given back.
  const before = (await api('GET', '/billing/status', { token: A })).data.billsGenerated;
  const tooMany = await api('POST', '/invoices', { token: A, body: { items: [{ product: p1.data._id, name: 'Rice 5kg', quantity: 9, price: 850 }], paidAmount: 0, customerDetails: { name: 'Ram', mobile: '9800000001' } } });
  assert.equal(tooMany.status, 400);
  assert.equal((await api('GET', '/billing/status', { token: A })).data.billsGenerated, before);

  assert.equal((await api('GET', `/invoices/${inv.data._id}`, { token: B })).status, 404);
});

test('free limit, concurrency and every payment route', { skip }, async () => {
  const { token } = await register('c@example.com');
  const admin = await register('boss@example.com');

  // An account created before billing existed has no counter at all.
  const side = await mongoose.createConnection(URI).asPromise();
  await side.collection('users').updateOne({ email: 'c@example.com' }, { $unset: { billsGenerated: 1 } });
  await side.close();
  assert.equal((await api('GET', '/billing/status', { token })).data.freeRemaining, 10);

  const prod = await api('POST', '/products', { token, body: { name: 'Pen', sellingPrice: 10, quantity: 5 } });

  // 8 parallel sales of 1 pen against stock of 5: exactly 5 succeed.
  const sale = () => api('POST', '/invoices', { token, body: { items: [{ product: prod.data._id, name: 'Pen', quantity: 1, price: 10 }], paidAmount: 10 } });
  const results = await Promise.all(Array.from({ length: 8 }, sale));
  assert.equal(results.filter((r) => r.status === 201).length, 5);
  assert.equal((await api('GET', `/products/${prod.data._id}`, { token })).data.quantity, 0);
  assert.equal((await api('GET', '/billing/status', { token })).data.billsGenerated, 5);

  // 5 free bills left, 8 requests at once: exactly 5 pass, 3 get 402.
  const manual = () => api('POST', '/invoices', { token, body: { items: [{ name: 'Service', quantity: 1, price: 5 }], paidAmount: 5 } });
  const more = await Promise.all(Array.from({ length: 8 }, manual));
  assert.equal(more.filter((r) => r.status === 201).length, 5);
  assert.equal(more.filter((r) => r.status === 402).length, 3);

  let st = (await api('GET', '/billing/status', { token })).data;
  assert.equal(st.billsGenerated, 10);
  assert.equal(st.canCreateBill, false);
  assert.equal(st.plans.find((p) => p.months === 3).amount, 300);
  assert.equal(st.gateways.esewa, true);
  assert.equal(st.gateways.manual.accountNumber, '0011223344');

  // Bank transfer: needs admin approval; same reference cannot be reused.
  assert.equal((await api('POST', '/billing/manual', { token, body: { months: 1, provider: 'bank', reference: '12' } })).status, 400);
  const sub = await api('POST', '/billing/manual', { token, body: { months: 1, provider: 'bank', reference: 'TXN-998877', note: 'paid' } });
  assert.equal(sub.status, 201, JSON.stringify(sub));
  assert.equal((await api('POST', '/billing/manual', { token: admin.token, body: { months: 1, provider: 'bank', reference: 'txn-998877' } })).status, 409);
  assert.equal((await manual()).status, 402);

  assert.equal((await api('GET', '/billing/admin/pending', { token })).status, 403);
  assert.equal((await api('POST', `/billing/admin/${sub.data.id}/approve`, { token })).status, 403);
  const pending = await api('GET', '/billing/admin/pending', { token: admin.token });
  assert.equal(pending.data.length, 1);
  assert.equal(pending.data[0].amount, 100);
  assert.equal(pending.data[0].userEmail, 'c@example.com');
  assert.equal((await api('POST', `/billing/admin/${sub.data.id}/approve`, { token: admin.token })).status, 200);
  assert.equal((await api('POST', `/billing/admin/${sub.data.id}/approve`, { token: admin.token })).status, 200); // repeat is harmless
  assert.equal((await manual()).status, 201);

  st = (await api('GET', '/billing/status', { token })).data;
  assert.equal(st.subscriptionActive, true);
  const firstUntil = new Date(st.subscriptionUntil).getTime();
  assert.ok(firstUntil > Date.now() + 27 * 86400000 && firstUntil < Date.now() + 32 * 86400000);

  // Rejecting frees the reference again.
  const bad = await api('POST', '/billing/manual', { token, body: { months: 1, provider: 'bank', reference: 'FAKE-0001' } });
  assert.equal((await api('POST', `/billing/admin/${bad.data.id}/reject`, { token: admin.token, body: { reason: 'not found' } })).status, 200);
  assert.equal((await api('POST', `/billing/admin/${bad.data.id}/approve`, { token: admin.token })).status, 409);
  assert.equal((await api('POST', '/billing/manual', { token, body: { months: 1, provider: 'bank', reference: 'FAKE-0001' } })).status, 201);

  // eSewa: signed callback adds 3 months on top of the running plan.
  const start = await api('POST', '/billing/esewa/start', { token, body: { months: 3 } });
  assert.equal(start.status, 200, JSON.stringify(start));
  assert.equal(start.data.fields.total_amount, '300');
  assert.equal(start.data.fields.product_code, 'EPAYTEST');
  const uuid = start.data.fields.transaction_uuid;
  const body = { transaction_code: 'ABC', status: 'COMPLETE', total_amount: '300.0', transaction_uuid: uuid, product_code: 'EPAYTEST', signed_field_names: 'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names' };
  const msg = body.signed_field_names.split(',').map((f) => `${f}=${body[f]}`).join(',');
  const good = Buffer.from(JSON.stringify({ ...body, signature: esewa.sign(msg) })).toString('base64');
  const forged = Buffer.from(JSON.stringify({ ...body, total_amount: '1.0', signature: esewa.sign(msg) })).toString('base64');
  assert.equal((await api('POST', '/billing/esewa/verify', { token, body: { data: forged } })).status, 400);
  assert.equal((await api('POST', '/billing/esewa/verify', { token: admin.token, body: { data: good } })).status, 404);
  const ok = await api('POST', '/billing/esewa/verify', { token, body: { data: good } });
  assert.equal(ok.data.status, 'completed', JSON.stringify(ok));
  const again = await api('POST', '/billing/esewa/verify', { token, body: { data: good } });
  assert.equal(again.data.alreadyActive, true);
  const afterEsewa = new Date((await api('GET', '/billing/status', { token })).data.subscriptionUntil).getTime();
  assert.ok(afterEsewa - firstUntil > 85 * 86400000 && afterEsewa - firstUntil < 95 * 86400000);

  // Khalti: amount in paisa, lookup confirms.
  const k = await api('POST', '/billing/khalti/start', { token, body: { months: 1 } });
  assert.match(k.data.paymentUrl, /khalti\.com/);
  assert.equal(khaltiOrders.get('PIDX1'), 10000);
  assert.equal((await api('POST', '/billing/khalti/verify', { token: admin.token, body: { pidx: 'PIDX1' } })).status, 404);
  assert.equal((await api('POST', '/billing/khalti/verify', { token, body: { pidx: 'PIDX1' } })).data.status, 'completed');

  assert.equal((await api('POST', '/billing/esewa/start', { token, body: { months: 5 } })).status, 400);
  const hist = await api('GET', '/billing/history', { token });
  assert.equal(hist.data.filter((h) => h.status === 'completed').length, 3);
});
