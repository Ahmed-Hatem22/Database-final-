const test = require('node:test');
const assert = require('node:assert/strict');

const { evaluatePromoCode, getStockStatus, roundCurrency } = require('../src/utils/pricing');
const { withTransaction } = require('../src/config/db');
const { mapMySqlError, AppError } = require('../src/middleware/errorHandler');
const { signToken, authenticate, requireRole } = require('../src/middleware/auth');

test('evaluatePromoCode calculates percentage and fixed discounts accurately', () => {
  const percentPromo = {
    code: 'VOLT10',
    is_active: 1,
    discount_type: 'PERCENT',
    discount_value: 10,
    min_order_amount: 50,
    max_uses: 100,
    times_used: 5,
    expires_at: '2030-01-01T00:00:00Z',
  };

  const res1 = evaluatePromoCode(percentPromo, 199.99, new Date('2026-12-15T00:00:00Z'));
  assert.equal(res1.valid, true);
  assert.equal(res1.discountAmount, 20.0);
  assert.equal(res1.totalAmount, 179.99);

  const fixedPromo = {
    code: 'SAVE25',
    is_active: 1,
    discount_type: 'FIXED',
    discount_value: 25,
    min_order_amount: 10,
    max_uses: null,
    times_used: 0,
    expires_at: null,
  };

  // Discount capped at subtotal
  const res2 = evaluatePromoCode(fixedPromo, 15, new Date('2026-12-15T00:00:00Z'));
  assert.equal(res2.valid, true);
  assert.equal(res2.discountAmount, 15);
  assert.equal(res2.totalAmount, 0);
});

test('evaluatePromoCode rejects expired, inactive, capped, and under-minimum promos', () => {
  const base = {
    code: 'TEST',
    is_active: 1,
    discount_type: 'PERCENT',
    discount_value: 15,
    min_order_amount: 100,
    max_uses: 2,
    times_used: 1,
    expires_at: '2027-01-01T00:00:00Z',
  };
  const now = new Date('2026-12-15T00:00:00Z');

  assert.equal(evaluatePromoCode(null, 200, now).valid, false);
  assert.equal(evaluatePromoCode({ ...base, is_active: 0 }, 200, now).valid, false);
  assert.equal(evaluatePromoCode({ ...base, expires_at: '2025-01-01T00:00:00Z' }, 200, now).valid, false);
  assert.equal(evaluatePromoCode({ ...base, times_used: 2 }, 200, now).valid, false);
  assert.equal(evaluatePromoCode(base, 99.99, now).valid, false);
});

test('getStockStatus classifies stock levels correctly', () => {
  assert.equal(getStockStatus(0, 5), 'OUT_OF_STOCK');
  assert.equal(getStockStatus(5, 5), 'LOW_STOCK');
  assert.equal(getStockStatus(3, 10), 'LOW_STOCK');
  assert.equal(getStockStatus(11, 10), 'IN_STOCK');
  assert.equal(roundCurrency(10.005), 10.01);
});

test('withTransaction commits on success and rolls back on failure', async () => {
  const events = [];
  const fakePool = {
    async getConnection() {
      return {
        async beginTransaction() { events.push('begin'); },
        async commit() { events.push('commit'); },
        async rollback() { events.push('rollback'); },
        release() { events.push('release'); },
      };
    },
  };

  const out = await withTransaction(async () => 'ok', fakePool);
  assert.equal(out, 'ok');
  assert.deepEqual(events, ['begin', 'commit', 'release']);

  events.length = 0;
  await assert.rejects(
    () =>
      withTransaction(async () => {
        throw new AppError('Stock exhausted', 400);
      }, fakePool),
    /Stock exhausted/
  );
  assert.deepEqual(events, ['begin', 'rollback', 'release']);
});

test('mapMySqlError maps SQLSTATE 45000 triggers and constraint violations', () => {
  const triggerErr = { sqlState: '45000', sqlMessage: 'Insufficient product stock for requested quantity.' };
  const mappedTrigger = mapMySqlError(triggerErr);
  assert.equal(mappedTrigger.statusCode, 400);
  assert.match(mappedTrigger.message, /Insufficient product stock/);

  const dupErr = { code: 'ER_DUP_ENTRY' };
  assert.equal(mapMySqlError(dupErr).statusCode, 409);
});

test('JWT auth middleware validates token and enforces roles', () => {
  const token = signToken({ user_id: 1, email: 'admin@voltcraft.com', role: 'ADMIN' });
  const req = { headers: { authorization: `Bearer ${token}` } };
  let nextCalled = false;
  authenticate(req, {}, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(req.user.role, 'ADMIN');

  let forbiddenStatus = null;
  const mockRes = {
    status(code) {
      forbiddenStatus = code;
      return { json() {} };
    },
  };
  requireRole('CUSTOMER')(req, mockRes, () => {
    assert.fail('Should not allow ADMIN on CUSTOMER-only route');
  });
  assert.equal(forbiddenStatus, 403);
});
