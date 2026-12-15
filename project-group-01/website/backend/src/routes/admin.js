const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { getStockStatus, roundCurrency } = require('../utils/pricing');
const {
  requireNonEmptyString,
  requirePositiveInt,
  requireNonNegativeInt,
  requirePositiveNumber,
  requireNonNegativeNumber,
} = require('../utils/validators');
const { hydrateOrders } = require('./orders');

const router = express.Router();

router.use(authenticate, requireRole('ADMIN'));

// A2: Track product stock and identify low-stock items + pending incoming qty
router.get('/stock', async (req, res, next) => {
  try {
    const lowStockOnly = req.query.lowStockOnly === 'true';
    const [rows] = await pool.execute(
      `SELECT p.product_id, p.sku, p.name, p.unit_price, p.stock_qty, p.reorder_level, p.is_active,
              c.name AS category_name, s.supplier_id, s.name AS supplier_name, s.contact_email AS supplier_email,
              COALESCE((
                SELECT SUM(soi.quantity)
                FROM supplier_order_items soi
                INNER JOIN supplier_orders so ON so.supplier_order_id = soi.supplier_order_id
                WHERE soi.product_id = p.product_id AND so.status = 'PENDING'
              ), 0) AS pending_restock_qty
       FROM products p
       INNER JOIN categories c ON c.category_id = p.category_id
       INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
       ${lowStockOnly ? 'WHERE p.stock_qty <= p.reorder_level' : ''}
       ORDER BY (p.stock_qty <= p.reorder_level) DESC, p.stock_qty ASC, p.name ASC`
    );

    return res.json({
      success: true,
      data: rows.map((r) => ({
        productId: r.product_id,
        sku: r.sku,
        name: r.name,
        categoryName: r.category_name,
        supplierId: r.supplier_id,
        supplierName: r.supplier_name,
        supplierEmail: r.supplier_email,
        unitPrice: Number(r.unit_price),
        stockQty: Number(r.stock_qty),
        reorderLevel: Number(r.reorder_level),
        pendingRestockQty: Number(r.pending_restock_qty),
        availability: getStockStatus(r.stock_qty, r.reorder_level),
        isActive: Boolean(r.is_active),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/stock/:id', async (req, res, next) => {
  try {
    const productId = requirePositiveInt(req.params.id, 'Product ID');
    const rawStockQty = req.body && req.body.stockQty;
    if (typeof rawStockQty !== 'number') {
      throw new AppError('Stock quantity must be a non-negative integer.', 400, 'VALIDATION_ERROR');
    }
    const stockQty = requireNonNegativeInt(rawStockQty, 'Stock quantity');

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT product_id FROM products WHERE product_id = ? FOR UPDATE',
        [productId]
      );
      if (rows.length === 0) {
        throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
      }
      await conn.execute('UPDATE products SET stock_qty = ? WHERE product_id = ?', [stockQty, productId]);
    });

    return res.json({
      success: true,
      message: `Stock quantity for product #${productId} updated to ${stockQty}.`,
      data: { productId, stockQty },
    });
  } catch (err) {
    return next(err);
  }
});

// A2 & A3: List all supplier orders with nested line items
router.get('/supplier-orders', async (req, res, next) => {
  try {
    const statusFilter = req.query.status ? String(req.query.status).toUpperCase() : null;
    const params = [];
    let whereClause = '';
    if (statusFilter && ['PENDING', 'RECEIVED', 'CANCELLED'].includes(statusFilter)) {
      whereClause = 'WHERE so.status = ?';
      params.push(statusFilter);
    }

    const [orders] = await pool.execute(
      `SELECT so.supplier_order_id, so.supplier_id, s.name AS supplier_name, s.contact_name, s.contact_email,
              so.admin_id, u.full_name AS admin_name, so.status, so.notes, so.ordered_at, so.received_at
       FROM supplier_orders so
       INNER JOIN suppliers s ON s.supplier_id = so.supplier_id
       INNER JOIN users u ON u.user_id = so.admin_id
       ${whereClause}
       ORDER BY (so.status = 'PENDING') DESC, so.ordered_at DESC, so.supplier_order_id DESC`,
      params
    );

    if (orders.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const poIds = orders.map((o) => o.supplier_order_id);
    const placeholders = poIds.map(() => '?').join(', ');
    const [items] = await pool.execute(
      `SELECT soi.supplier_order_item_id, soi.supplier_order_id, soi.product_id,
              p.sku, p.name AS product_name, p.stock_qty AS current_stock,
              soi.quantity, soi.unit_cost
       FROM supplier_order_items soi
       INNER JOIN products p ON p.product_id = soi.product_id
       WHERE soi.supplier_order_id IN (${placeholders})
       ORDER BY soi.supplier_order_item_id ASC`,
      poIds
    );

    const itemsByPo = new Map();
    for (const item of items) {
      if (!itemsByPo.has(item.supplier_order_id)) {
        itemsByPo.set(item.supplier_order_id, []);
      }
      itemsByPo.get(item.supplier_order_id).push({
        supplierOrderItemId: item.supplier_order_item_id,
        productId: item.product_id,
        sku: item.sku,
        productName: item.product_name,
        currentStock: Number(item.current_stock),
        quantity: Number(item.quantity),
        unitCost: Number(item.unit_cost),
        lineCost: roundCurrency(Number(item.quantity) * Number(item.unit_cost)),
      });
    }

    const payload = orders.map((o) => {
      const poItems = itemsByPo.get(o.supplier_order_id) || [];
      const totalCost = roundCurrency(poItems.reduce((acc, i) => acc + i.lineCost, 0));
      const totalUnits = poItems.reduce((acc, i) => acc + i.quantity, 0);
      return {
        supplierOrderId: o.supplier_order_id,
        supplierId: o.supplier_id,
        supplierName: o.supplier_name,
        contactName: o.contact_name,
        contactEmail: o.contact_email,
        adminId: o.admin_id,
        adminName: o.admin_name,
        status: o.status,
        notes: o.notes,
        orderedAt: o.ordered_at,
        receivedAt: o.received_at,
        totalUnits,
        totalCost,
        items: poItems,
      };
    });

    return res.json({ success: true, data: payload });
  } catch (err) {
    return next(err);
  }
});

// A2: Create a supplier restock order inside an explicit transaction
router.post('/supplier-orders', async (req, res, next) => {
  try {
    const supplierId = requirePositiveInt(req.body.supplierId, 'Supplier ID');
    const notes = req.body.notes ? String(req.body.notes).trim() : null;
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    if (rawItems.length === 0) {
      throw new AppError('At least one product line item is required.', 400, 'VALIDATION_ERROR');
    }

    const items = rawItems.map((item) => ({
      productId: requirePositiveInt(item.productId, 'Product ID'),
      quantity: requirePositiveInt(item.quantity, 'Quantity'),
      unitCost: requirePositiveNumber(item.unitCost, 'Unit cost'),
    }));

    const supplierOrderId = await withTransaction(async (conn) => {
      const [supRows] = await conn.execute('SELECT supplier_id FROM suppliers WHERE supplier_id = ?', [supplierId]);
      if (supRows.length === 0) {
        throw new AppError('Supplier not found.', 404, 'SUPPLIER_NOT_FOUND');
      }

      const [poResult] = await conn.execute(
        `INSERT INTO supplier_orders (supplier_id, admin_id, status, notes)
         VALUES (?, ?, 'PENDING', ?)`,
        [supplierId, req.user.userId, notes]
      );
      const poId = poResult.insertId;

      for (const item of items) {
        // Trigger trg_soi_before_insert also enforces product belongs to supplierId
        await conn.execute(
          `INSERT INTO supplier_order_items (supplier_order_id, product_id, quantity, unit_cost)
           VALUES (?, ?, ?, ?)`,
          [poId, item.productId, item.quantity, item.unitCost]
        );
      }
      return poId;
    });

    return res.status(201).json({
      success: true,
      message: `Supplier order #${supplierOrderId} created.`,
      data: { supplierOrderId },
    });
  } catch (err) {
    return next(err);
  }
});

// A3: Confirm arrival of a PENDING supplier order -> triggers trg_supplier_orders_after_update to increment stock
router.patch('/supplier-orders/:id/confirm', async (req, res, next) => {
  try {
    const supplierOrderId = requirePositiveInt(req.params.id, 'Supplier Order ID');

    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT supplier_order_id, status FROM supplier_orders WHERE supplier_order_id = ? FOR UPDATE',
        [supplierOrderId]
      );
      if (rows.length === 0) {
        throw new AppError('Supplier order not found.', 404, 'SUPPLIER_ORDER_NOT_FOUND');
      }
      if (rows[0].status !== 'PENDING') {
        throw new AppError(
          `Supplier order #${supplierOrderId} is already ${rows[0].status}.`,
          400,
          'INVALID_STATUS_TRANSITION'
        );
      }

      // Fires trg_supplier_orders_before_update (sets received_at) & trg_supplier_orders_after_update (updates products.stock_qty)
      await conn.execute(
        `UPDATE supplier_orders SET status = 'RECEIVED' WHERE supplier_order_id = ?`,
        [supplierOrderId]
      );

      const [updatedItems] = await conn.execute(
        `SELECT p.product_id, p.name, p.stock_qty, soi.quantity AS received_qty
         FROM supplier_order_items soi
         INNER JOIN products p ON p.product_id = soi.product_id
         WHERE soi.supplier_order_id = ?`,
        [supplierOrderId]
      );
      return updatedItems;
    });

    return res.json({
      success: true,
      message: `Supplier order #${supplierOrderId} confirmed as RECEIVED and stock updated.`,
      data: {
        supplierOrderId,
        updatedProducts: result.map((r) => ({
          productId: r.product_id,
          name: r.name,
          receivedQty: Number(r.received_qty),
          newStockQty: Number(r.stock_qty),
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
});

// A3: Cancel a PENDING supplier order
router.patch('/supplier-orders/:id/cancel', async (req, res, next) => {
  try {
    const supplierOrderId = requirePositiveInt(req.params.id, 'Supplier Order ID');

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT status FROM supplier_orders WHERE supplier_order_id = ? FOR UPDATE',
        [supplierOrderId]
      );
      if (rows.length === 0) {
        throw new AppError('Supplier order not found.', 404, 'SUPPLIER_ORDER_NOT_FOUND');
      }
      if (rows[0].status !== 'PENDING') {
        throw new AppError('Only PENDING supplier orders can be cancelled.', 400, 'INVALID_STATUS_TRANSITION');
      }
      await conn.execute(`UPDATE supplier_orders SET status = 'CANCELLED' WHERE supplier_order_id = ?`, [
        supplierOrderId,
      ]);
    });

    return res.json({ success: true, message: `Supplier order #${supplierOrderId} cancelled.` });
  } catch (err) {
    return next(err);
  }
});

// A4: List promo codes
router.get('/promo-codes', async (_req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM promo_codes ORDER BY created_at DESC, promo_code_id DESC');
    return res.json({
      success: true,
      data: rows.map((p) => ({
        promoCodeId: p.promo_code_id,
        code: p.code,
        description: p.description,
        discountType: p.discount_type,
        discountValue: Number(p.discount_value),
        minOrderAmount: Number(p.min_order_amount),
        maxUses: p.max_uses === null ? null : Number(p.max_uses),
        timesUsed: Number(p.times_used),
        expiresAt: p.expires_at,
        isActive: Boolean(p.is_active),
        createdAt: p.created_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// A4: Create promo code
router.post('/promo-codes', async (req, res, next) => {
  try {
    const code = requireNonEmptyString(req.body.code, 'Promo code', 2).toUpperCase();
    const description = req.body.description ? String(req.body.description).trim() : null;
    const discountType = String(req.body.discountType || '').toUpperCase();
    if (!['PERCENT', 'FIXED'].includes(discountType)) {
      throw new AppError('Discount type must be PERCENT or FIXED.', 400, 'VALIDATION_ERROR');
    }
    const discountValue = requirePositiveNumber(req.body.discountValue, 'Discount value');
    if (discountType === 'PERCENT' && discountValue > 100) {
      throw new AppError('Percentage discount cannot exceed 100%.', 400, 'VALIDATION_ERROR');
    }
    const minOrderAmount = requireNonNegativeNumber(req.body.minOrderAmount ?? 0, 'Minimum order amount');
    const maxUses =
      req.body.maxUses === null || req.body.maxUses === '' || req.body.maxUses === undefined
        ? null
        : requirePositiveInt(req.body.maxUses, 'Max uses');
    const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      throw new AppError('Invalid expiration date.', 400, 'VALIDATION_ERROR');
    }
    const isActive = req.body.isActive === undefined ? 1 : req.body.isActive ? 1 : 0;

    const [result] = await pool.execute(
      `INSERT INTO promo_codes (code, description, discount_type, discount_value, min_order_amount, max_uses, expires_at, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [code, description, discountType, discountValue, minOrderAmount, maxUses, expiresAt, isActive]
    );

    return res.status(201).json({
      success: true,
      data: { promoCodeId: result.insertId, code },
    });
  } catch (err) {
    return next(err);
  }
});

// A4: Update promo code
router.put('/promo-codes/:id', async (req, res, next) => {
  try {
    const promoCodeId = requirePositiveInt(req.params.id, 'Promo code ID');
    const code = requireNonEmptyString(req.body.code, 'Promo code', 2).toUpperCase();
    const description = req.body.description ? String(req.body.description).trim() : null;
    const discountType = String(req.body.discountType || '').toUpperCase();
    if (!['PERCENT', 'FIXED'].includes(discountType)) {
      throw new AppError('Discount type must be PERCENT or FIXED.', 400, 'VALIDATION_ERROR');
    }
    const discountValue = requirePositiveNumber(req.body.discountValue, 'Discount value');
    if (discountType === 'PERCENT' && discountValue > 100) {
      throw new AppError('Percentage discount cannot exceed 100%.', 400, 'VALIDATION_ERROR');
    }
    const minOrderAmount = requireNonNegativeNumber(req.body.minOrderAmount ?? 0, 'Minimum order amount');
    const maxUses =
      req.body.maxUses === null || req.body.maxUses === '' || req.body.maxUses === undefined
        ? null
        : requirePositiveInt(req.body.maxUses, 'Max uses');
    const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      throw new AppError('Invalid expiration date.', 400, 'VALIDATION_ERROR');
    }
    const isActive = req.body.isActive === undefined ? 1 : req.body.isActive ? 1 : 0;

    const [updateResult] = await pool.execute(
      `UPDATE promo_codes
       SET code = ?, description = ?, discount_type = ?, discount_value = ?,
           min_order_amount = ?, max_uses = ?, expires_at = ?, is_active = ?
       WHERE promo_code_id = ?`,
      [code, description, discountType, discountValue, minOrderAmount, maxUses, expiresAt, isActive, promoCodeId]
    );

    if (updateResult.affectedRows === 0) {
      throw new AppError('Promo code not found.', 404, 'PROMO_NOT_FOUND');
    }

    return res.json({ success: true, message: `Promo code ${code} updated.` });
  } catch (err) {
    return next(err);
  }
});

// Admin customer orders overview & status update
router.get('/orders', async (_req, res, next) => {
  try {
    const [orderRows] = await pool.execute(
      `SELECT o.*, pc.code AS promo_code,
              u.full_name AS customer_name, u.email AS customer_email,
              pay.payment_method, pay.payment_status, pay.transaction_ref, pay.paid_at
       FROM orders o
       INNER JOIN users u ON u.user_id = o.customer_id
       LEFT JOIN promo_codes pc ON pc.promo_code_id = o.promo_code_id
       LEFT JOIN payments pay ON pay.order_id = o.order_id
       ORDER BY o.created_at DESC, o.order_id DESC`
    );
    const hydrated = await hydrateOrders(pool, orderRows);
    return res.json({ success: true, data: hydrated });
  } catch (err) {
    return next(err);
  }
});

router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    const orderId = requirePositiveInt(req.params.id, 'Order ID');
    const status = String(req.body.status || '').toUpperCase();
    const allowed = ['PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
    if (!allowed.includes(status)) {
      throw new AppError('Invalid order status.', 400, 'VALIDATION_ERROR');
    }

    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT status FROM orders WHERE order_id = ? FOR UPDATE', [orderId]);
      if (rows.length === 0) {
        throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
      }
      await conn.execute('UPDATE orders SET status = ? WHERE order_id = ?', [status, orderId]);
      if (status === 'CANCELLED') {
        await conn.execute("UPDATE payments SET payment_status = 'REFUNDED' WHERE order_id = ?", [orderId]);
      }
    });

    return res.json({ success: true, message: `Order #${orderId} status updated to ${status}.` });
  } catch (err) {
    return next(err);
  }
});

// A5: Analytical Reports (Sales, Top Customers, Best Sellers, Pending Supplier Orders, Promo Code Usage)
router.get('/reports', async (req, res, next) => {
  try {
    const fromDate = req.query.from ? String(req.query.from).trim() : null;
    const toDate = req.query.to ? String(req.query.to).trim() : null;

    const dateConditions = ["o.status <> 'CANCELLED'"];
    const dateParams = [];
    if (fromDate) {
      dateConditions.push('DATE(o.created_at) >= ?');
      dateParams.push(fromDate);
    }
    if (toDate) {
      dateConditions.push('DATE(o.created_at) <= ?');
      dateParams.push(toDate);
    }
    const salesWhere = `WHERE ${dateConditions.join(' AND ')}`;

    // 1a. Sales Summary
    const [salesSummaryRows] = await pool.execute(
      `SELECT COUNT(*) AS total_orders,
              COALESCE(SUM(o.subtotal_amount), 0) AS gross_sales,
              COALESCE(SUM(o.discount_amount), 0) AS total_discounts,
              COALESCE(SUM(o.total_amount), 0) AS net_revenue,
              COALESCE(AVG(o.total_amount), 0) AS avg_order_value
       FROM orders o
       ${salesWhere}`,
      dateParams
    );

    // 1b. Sales Breakdown by Day
    const [salesByDayRows] = await pool.execute(
      `SELECT DATE_FORMAT(o.created_at, '%Y-%m-%d') AS order_date,
              COUNT(*) AS order_count,
              SUM(o.subtotal_amount) AS gross_sales,
              SUM(o.discount_amount) AS discounts,
              SUM(o.total_amount) AS net_revenue
       FROM orders o
       ${salesWhere}
       GROUP BY DATE_FORMAT(o.created_at, '%Y-%m-%d')
       ORDER BY order_date DESC`,
      dateParams
    );

    // 2. Top Customers
    const [topCustomerRows] = await pool.execute(
      `SELECT u.user_id, u.full_name, u.email,
              COUNT(o.order_id) AS order_count,
              COALESCE(SUM(o.total_amount), 0) AS total_spent,
              MAX(o.created_at) AS last_order_at
       FROM users u
       INNER JOIN orders o ON o.customer_id = u.user_id AND o.status <> 'CANCELLED'
       GROUP BY u.user_id, u.full_name, u.email
       ORDER BY total_spent DESC, order_count DESC
       LIMIT 10`
    );

    // 3. Best Sellers
    const [bestSellerRows] = await pool.execute(
      `SELECT p.product_id, p.sku, p.name, c.name AS category_name, p.stock_qty,
              SUM(oi.quantity) AS units_sold,
              SUM(oi.quantity * oi.unit_price) AS revenue_generated
       FROM order_items oi
       INNER JOIN orders o ON o.order_id = oi.order_id AND o.status <> 'CANCELLED'
       INNER JOIN products p ON p.product_id = oi.product_id
       INNER JOIN categories c ON c.category_id = p.category_id
       GROUP BY p.product_id, p.sku, p.name, c.name, p.stock_qty
       ORDER BY units_sold DESC, revenue_generated DESC
       LIMIT 10`
    );

    // 4. Pending Supplier Orders
    const [pendingPoRows] = await pool.execute(
      `SELECT so.supplier_order_id, s.name AS supplier_name, s.contact_email,
              u.full_name AS requested_by, so.ordered_at, so.notes,
              COUNT(soi.supplier_order_item_id) AS line_count,
              COALESCE(SUM(soi.quantity), 0) AS total_units,
              COALESCE(SUM(soi.quantity * soi.unit_cost), 0) AS estimated_cost
       FROM supplier_orders so
       INNER JOIN suppliers s ON s.supplier_id = so.supplier_id
       INNER JOIN users u ON u.user_id = so.admin_id
       LEFT JOIN supplier_order_items soi ON soi.supplier_order_id = so.supplier_order_id
       WHERE so.status = 'PENDING'
       GROUP BY so.supplier_order_id, s.name, s.contact_email, u.full_name, so.ordered_at, so.notes
       ORDER BY so.ordered_at ASC`
    );

    // 5. Promo Code Usage
    const [promoUsageRows] = await pool.execute(
      `SELECT pc.promo_code_id, pc.code, pc.discount_type, pc.discount_value,
              pc.max_uses, pc.times_used, pc.is_active, pc.expires_at,
              COUNT(o.order_id) AS orders_count,
              COALESCE(SUM(o.discount_amount), 0) AS total_discount_granted,
              COALESCE(SUM(o.total_amount), 0) AS revenue_with_promo
       FROM promo_codes pc
       LEFT JOIN orders o ON o.promo_code_id = pc.promo_code_id AND o.status <> 'CANCELLED'
       GROUP BY pc.promo_code_id, pc.code, pc.discount_type, pc.discount_value,
                pc.max_uses, pc.times_used, pc.is_active, pc.expires_at
       ORDER BY pc.times_used DESC, total_discount_granted DESC`
    );

    const summary = salesSummaryRows[0];
    return res.json({
      success: true,
      data: {
        salesSummary: {
          totalOrders: Number(summary.total_orders),
          grossSales: roundCurrency(summary.gross_sales),
          totalDiscounts: roundCurrency(summary.total_discounts),
          netRevenue: roundCurrency(summary.net_revenue),
          avgOrderValue: roundCurrency(summary.avg_order_value),
        },
        salesByDay: salesByDayRows.map((r) => ({
          orderDate: r.order_date,
          orderCount: Number(r.order_count),
          grossSales: roundCurrency(r.gross_sales),
          discounts: roundCurrency(r.discounts),
          netRevenue: roundCurrency(r.net_revenue),
        })),
        topCustomers: topCustomerRows.map((r) => ({
          userId: r.user_id,
          fullName: r.full_name,
          email: r.email,
          orderCount: Number(r.order_count),
          totalSpent: roundCurrency(r.total_spent),
          lastOrderAt: r.last_order_at,
        })),
        bestSellers: bestSellerRows.map((r) => ({
          productId: r.product_id,
          sku: r.sku,
          name: r.name,
          categoryName: r.category_name,
          stockQty: Number(r.stock_qty),
          unitsSold: Number(r.units_sold),
          revenueGenerated: roundCurrency(r.revenue_generated),
        })),
        pendingSupplierOrders: pendingPoRows.map((r) => ({
          supplierOrderId: r.supplier_order_id,
          supplierName: r.supplier_name,
          contactEmail: r.contact_email,
          requestedBy: r.requested_by,
          orderedAt: r.ordered_at,
          notes: r.notes,
          lineCount: Number(r.line_count),
          totalUnits: Number(r.total_units),
          estimatedCost: roundCurrency(r.estimated_cost),
        })),
        promoCodeUsage: promoUsageRows.map((r) => ({
          promoCodeId: r.promo_code_id,
          code: r.code,
          discountType: r.discount_type,
          discountValue: Number(r.discount_value),
          maxUses: r.max_uses === null ? null : Number(r.max_uses),
          timesUsed: Number(r.times_used),
          isActive: Boolean(r.is_active),
          expiresAt: r.expires_at,
          ordersCount: Number(r.orders_count),
          totalDiscountGranted: roundCurrency(r.total_discount_granted),
          revenueWithPromo: roundCurrency(r.revenue_with_promo),
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
