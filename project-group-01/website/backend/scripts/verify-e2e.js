require('dotenv').config();
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

async function run() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  async function req(method, path, body = null, token = null) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, json };
  }

  try {
    console.log('1. Checking /api/health...');
    const health = await req('GET', '/health');
    assert.equal(health.status, 200);

    console.log('2. Testing C1 Customer Sign Up & Profile Update...');
    const uniqueEmail = `e2e_${Date.now()}@example.com`;
    const reg = await req('POST', '/auth/register', {
      fullName: 'E2E Tester',
      email: uniqueEmail,
      password: 'Password123!',
      phone: '+20-100-000-0000',
      shippingAddress: '10 Test Blvd, Alexandria',
    });
    assert.equal(reg.status, 201);
    const custToken = reg.json.data.token;

    const prof = await req(
      'PUT',
      '/auth/me',
      { fullName: 'E2E Tester Updated', phone: '+20-100-111-2222', shippingAddress: '20 Updated St, Alexandria' },
      custToken
    );
    assert.equal(prof.status, 200);
    assert.equal(prof.json.data.fullName, 'E2E Tester Updated');

    console.log('3. Testing C2 Product Search & Availability...');
    const search = await req('GET', '/products?q=VoltCraft&availability=IN_STOCK');
    assert.equal(search.status, 200);
    assert.ok(search.json.data.length >= 1);
    const targetProduct = search.json.data[0];
    const initialStock = targetProduct.stockQty;

    console.log('4. Testing C3 Cart Add & Update...');
    const addCart = await req('POST', '/cart/items', { productId: targetProduct.productId, quantity: 2 }, custToken);
    assert.equal(addCart.status, 201);
    assert.equal(addCart.json.data.totalItems, 2);

    console.log('5. Testing C4 Expired Promo Rejection & Atomic Checkout Transaction...');
    const badPromo = await req('POST', '/orders/preview-promo', { code: 'EXPIRED20' }, custToken);
    assert.equal(badPromo.status, 400);

    const checkout = await req(
      'POST',
      '/orders/checkout',
      { shippingAddress: '20 Updated St, Alexandria', paymentMethod: 'CREDIT_CARD', promoCode: 'VOLT10' },
      custToken
    );
    assert.equal(checkout.status, 201);
    const newOrderId = checkout.json.data.orderId;

    // Verify stock deducted in MySQL via trigger
    const afterProd = await req('GET', `/products/${targetProduct.productId}`);
    assert.equal(afterProd.json.data.stockQty, initialStock - 2);

    console.log('6. Testing C5 Customer Order History...');
    const myOrders = await req('GET', '/orders', null, custToken);
    assert.equal(myOrders.status, 200);
    assert.ok(myOrders.json.data.some((o) => o.orderId === newOrderId));

    console.log('7. Testing A1 Admin Product Create & Update...');
    const adminLogin = await req('POST', '/auth/login', { email: 'admin@voltcraft.com', password: 'Admin@123' });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.json.data.token;

    const newSku = `VC-E2E-${Date.now()}`;
    const createdProd = await req(
      'POST',
      '/products',
      {
        sku: newSku,
        name: 'E2E Test Mechanical Switch Pack',
        description: 'Temporary E2E verification item',
        categoryId: 1,
        supplierId: 1,
        unitPrice: 39.99,
        stockQty: 2,
        reorderLevel: 10,
      },
      adminToken
    );
    assert.equal(createdProd.status, 201);
    const createdPid = createdProd.json.data.productId;

    console.log('8. Testing A2 Low Stock & A3 Supplier Order Arrival Trigger...');
    const lowStock = await req('GET', '/admin/stock?lowStockOnly=true', null, adminToken);
    assert.equal(lowStock.status, 200);
    assert.ok(lowStock.json.data.some((p) => p.productId === createdPid));

    const po = await req(
      'POST',
      '/admin/supplier-orders',
      {
        supplierId: 1,
        notes: 'E2E restock verification',
        items: [{ productId: createdPid, quantity: 10, unitCost: 20.0 }],
      },
      adminToken
    );
    assert.equal(po.status, 201);
    const poId = po.json.data.supplierOrderId;

    const confirmPo = await req('PATCH', `/admin/supplier-orders/${poId}/confirm`, {}, adminToken);
    assert.equal(confirmPo.status, 200);
    assert.equal(confirmPo.json.data.updatedProducts[0].newStockQty, 12);

    console.log('9. Testing A4 Promo Code Create...');
    const promoRes = await req(
      'POST',
      '/admin/promo-codes',
      { code: `E2E${Date.now().toString().slice(-5)}`, discountType: 'PERCENT', discountValue: 15, minOrderAmount: 20 },
      adminToken
    );
    assert.equal(promoRes.status, 201);

    console.log('10. Testing A5 All 5 Admin Reports...');
    const reports = await req('GET', '/admin/reports', null, adminToken);
    assert.equal(reports.status, 200);
    assert.ok(reports.json.data.salesSummary.totalOrders >= 7);
    assert.ok(reports.json.data.topCustomers.length >= 1);
    assert.ok(reports.json.data.bestSellers.length >= 1);
    assert.ok(reports.json.data.pendingSupplierOrders.length >= 2);
    assert.ok(reports.json.data.promoCodeUsage.length >= 4);

    console.log('\nALL LIVE MYSQL + EXPRESS E2E CHECKS PASSED (C1-C5, A1-A5, TRIGGERS & TRANSACTIONS)!\n');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
}

run().catch((err) => {
  console.error('E2E verification failed:', err);
  process.exit(1);
});
