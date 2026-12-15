const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../src/app');
const { signToken } = require('../src/middleware/auth');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Express app health, 404, and RBAC route guards work end-to-end', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'ok');

    const notFoundRes = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(notFoundRes.status, 404);

    // Protected customer cart route rejects unauthenticated caller
    const unauthCart = await fetch(`${baseUrl}/api/cart`);
    assert.equal(unauthCart.status, 401);

    // Admin route rejects CUSTOMER token
    const customerToken = signToken({ user_id: 3, email: 'sara@example.com', role: 'CUSTOMER' });
    const forbiddenAdmin = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(forbiddenAdmin.status, 403);

    const adminToken = signToken({ user_id: 1, email: 'admin@voltcraft.com', role: 'ADMIN' });
    for (const stockQty of [-1, 1.5, null, '3']) {
      const invalidStock = await fetch(`${baseUrl}/api/admin/stock/1`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ stockQty }),
      });
      assert.equal(invalidStock.status, 400);
    }

    // Customer checkout route rejects ADMIN token
    const forbiddenCheckout = await fetch(`${baseUrl}/api/orders/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ shippingAddress: '123 Test St', paymentMethod: 'CREDIT_CARD' }),
    });
    assert.equal(forbiddenCheckout.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
