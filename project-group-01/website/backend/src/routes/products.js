const express = require('express');
const { pool } = require('../config/db');
const { authenticate, optionalAuthenticate, requireRole } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { getStockStatus } = require('../utils/pricing');
const {
  requireNonEmptyString,
  requirePositiveInt,
  requireNonNegativeInt,
  requirePositiveNumber,
} = require('../utils/validators');

const router = express.Router();

const SORT_MAP = {
  newest: 'p.created_at DESC, p.product_id DESC',
  price_asc: 'p.unit_price ASC, p.product_id ASC',
  price_desc: 'p.unit_price DESC, p.product_id DESC',
  name_asc: 'p.name ASC',
};

function formatProduct(row) {
  return {
    productId: row.product_id,
    sku: row.sku,
    name: row.name,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    unitPrice: Number(row.unit_price),
    stockQty: Number(row.stock_qty),
    reorderLevel: Number(row.reorder_level),
    availability: getStockStatus(row.stock_qty, row.reorder_level),
    imageUrl: row.image_url,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Metadata: Categories & Suppliers
router.get('/meta', async (_req, res, next) => {
  try {
    const [categories] = await pool.execute(
      'SELECT category_id, name, description FROM categories ORDER BY name ASC'
    );
    const [suppliers] = await pool.execute(
      'SELECT supplier_id, name, contact_name, contact_email, phone FROM suppliers ORDER BY name ASC'
    );
    return res.json({
      success: true,
      data: {
        categories: categories.map((c) => ({
          categoryId: c.category_id,
          name: c.name,
          description: c.description,
        })),
        suppliers: suppliers.map((s) => ({
          supplierId: s.supplier_id,
          name: s.name,
          contactName: s.contact_name,
          contactEmail: s.contact_email,
          phone: s.phone,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
});

// C2 & Admin: Search and browse products with availability status
router.get('/', optionalAuthenticate, async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    const availability = typeof req.query.availability === 'string' ? req.query.availability.toUpperCase() : 'ALL';
    const sortKey = typeof req.query.sort === 'string' && SORT_MAP[req.query.sort] ? req.query.sort : 'newest';
    const isAdmin = req.user && req.user.role === 'ADMIN';
    const includeInactive = isAdmin && req.query.includeInactive === 'true';

    const conditions = [];
    const params = [];

    if (!includeInactive) {
      conditions.push('p.is_active = 1');
    }
    if (q) {
      conditions.push('(p.name LIKE ? OR p.sku LIKE ? OR p.description LIKE ? OR c.name LIKE ?)');
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern, pattern);
    }
    if (categoryId && Number.isInteger(categoryId) && categoryId > 0) {
      conditions.push('p.category_id = ?');
      params.push(categoryId);
    }
    if (availability === 'IN_STOCK') {
      conditions.push('p.stock_qty > 0');
    } else if (availability === 'LOW_STOCK') {
      conditions.push('p.stock_qty > 0 AND p.stock_qty <= p.reorder_level');
    } else if (availability === 'OUT_OF_STOCK') {
      conditions.push('p.stock_qty = 0');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBy = SORT_MAP[sortKey];

    const [rows] = await pool.execute(
      `SELECT p.product_id, p.sku, p.name, p.description, p.category_id, c.name AS category_name,
              p.supplier_id, s.name AS supplier_name, p.unit_price, p.stock_qty,
              p.reorder_level, p.image_url, p.is_active, p.created_at, p.updated_at
       FROM products p
       INNER JOIN categories c ON c.category_id = p.category_id
       INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );

    return res.json({
      success: true,
      data: rows.map(formatProduct),
    });
  } catch (err) {
    return next(err);
  }
});

// Get single product
router.get('/:id', async (req, res, next) => {
  try {
    const productId = requirePositiveInt(req.params.id, 'Product ID');
    const [rows] = await pool.execute(
      `SELECT p.product_id, p.sku, p.name, p.description, p.category_id, c.name AS category_name,
              p.supplier_id, s.name AS supplier_name, p.unit_price, p.stock_qty,
              p.reorder_level, p.image_url, p.is_active, p.created_at, p.updated_at
       FROM products p
       INNER JOIN categories c ON c.category_id = p.category_id
       INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
       WHERE p.product_id = ?`,
      [productId]
    );
    if (rows.length === 0) {
      throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
    }
    return res.json({ success: true, data: formatProduct(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// A1: Admin creates a new product
router.post('/', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const sku = requireNonEmptyString(req.body.sku, 'SKU', 2).toUpperCase();
    const name = requireNonEmptyString(req.body.name, 'Product name', 2);
    const description = req.body.description ? String(req.body.description).trim() : null;
    const categoryId = requirePositiveInt(req.body.categoryId, 'Category');
    const supplierId = requirePositiveInt(req.body.supplierId, 'Supplier');
    const unitPrice = requirePositiveNumber(req.body.unitPrice, 'Unit price');
    const stockQty = requireNonNegativeInt(req.body.stockQty ?? 0, 'Stock quantity');
    const reorderLevel = requireNonNegativeInt(req.body.reorderLevel ?? 10, 'Reorder level');
    const imageUrl = req.body.imageUrl ? String(req.body.imageUrl).trim() : null;
    const isActive = req.body.isActive === undefined ? 1 : req.body.isActive ? 1 : 0;

    const [result] = await pool.execute(
      `INSERT INTO products (sku, name, description, category_id, supplier_id, unit_price, stock_qty, reorder_level, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [sku, name, description, categoryId, supplierId, unitPrice, stockQty, reorderLevel, imageUrl, isActive]
    );

    const [rows] = await pool.execute(
      `SELECT p.product_id, p.sku, p.name, p.description, p.category_id, c.name AS category_name,
              p.supplier_id, s.name AS supplier_name, p.unit_price, p.stock_qty,
              p.reorder_level, p.image_url, p.is_active, p.created_at, p.updated_at
       FROM products p
       INNER JOIN categories c ON c.category_id = p.category_id
       INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
       WHERE p.product_id = ?`,
      [result.insertId]
    );

    return res.status(201).json({ success: true, data: formatProduct(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// A1: Admin updates an existing product
router.put('/:id', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const productId = requirePositiveInt(req.params.id, 'Product ID');
    const sku = requireNonEmptyString(req.body.sku, 'SKU', 2).toUpperCase();
    const name = requireNonEmptyString(req.body.name, 'Product name', 2);
    const description = req.body.description ? String(req.body.description).trim() : null;
    const categoryId = requirePositiveInt(req.body.categoryId, 'Category');
    const supplierId = requirePositiveInt(req.body.supplierId, 'Supplier');
    const unitPrice = requirePositiveNumber(req.body.unitPrice, 'Unit price');
    const stockQty = requireNonNegativeInt(req.body.stockQty, 'Stock quantity');
    const reorderLevel = requireNonNegativeInt(req.body.reorderLevel, 'Reorder level');
    const imageUrl = req.body.imageUrl ? String(req.body.imageUrl).trim() : null;
    const isActive = req.body.isActive === undefined ? 1 : req.body.isActive ? 1 : 0;

    const [updateResult] = await pool.execute(
      `UPDATE products
       SET sku = ?, name = ?, description = ?, category_id = ?, supplier_id = ?,
           unit_price = ?, stock_qty = ?, reorder_level = ?, image_url = ?, is_active = ?
       WHERE product_id = ?`,
      [sku, name, description, categoryId, supplierId, unitPrice, stockQty, reorderLevel, imageUrl, isActive, productId]
    );

    if (updateResult.affectedRows === 0) {
      throw new AppError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
    }

    const [rows] = await pool.execute(
      `SELECT p.product_id, p.sku, p.name, p.description, p.category_id, c.name AS category_name,
              p.supplier_id, s.name AS supplier_name, p.unit_price, p.stock_qty,
              p.reorder_level, p.image_url, p.is_active, p.created_at, p.updated_at
       FROM products p
       INNER JOIN categories c ON c.category_id = p.category_id
       INNER JOIN suppliers s ON s.supplier_id = p.supplier_id
       WHERE p.product_id = ?`,
      [productId]
    );

    return res.json({ success: true, data: formatProduct(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
