-- ============================================================================
-- VoltCraft Electronics - E-Commerce Order Processing System
-- Database Schema (MySQL 8.0+)
-- Strictly Normalized to 3NF / BCNF with Constraints, Indexes & Triggers
-- ============================================================================

DROP DATABASE IF EXISTS ecommerce_order_system;
CREATE DATABASE ecommerce_order_system
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ecommerce_order_system;

-- ----------------------------------------------------------------------------
-- 1. USERS (Customers and Admins)
-- ----------------------------------------------------------------------------
CREATE TABLE users (
    user_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name        VARCHAR(120) NOT NULL,
    email            VARCHAR(190) NOT NULL,
    password_hash    VARCHAR(255) NOT NULL,
    role             ENUM('CUSTOMER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER',
    phone            VARCHAR(30) NULL,
    shipping_address VARCHAR(300) NULL,
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT chk_users_fullname CHECK (CHAR_LENGTH(TRIM(full_name)) >= 2),
    CONSTRAINT chk_users_email CHECK (email LIKE '%_@_%._%')
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES
-- ----------------------------------------------------------------------------
CREATE TABLE categories (
    category_id  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    description  VARCHAR(500) NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_categories_name UNIQUE (name),
    CONSTRAINT chk_categories_name CHECK (CHAR_LENGTH(TRIM(name)) >= 2)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. SUPPLIERS
-- ----------------------------------------------------------------------------
CREATE TABLE suppliers (
    supplier_id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name           VARCHAR(150) NOT NULL,
    contact_name   VARCHAR(120) NOT NULL,
    contact_email  VARCHAR(190) NOT NULL,
    phone          VARCHAR(30) NOT NULL,
    address        VARCHAR(300) NOT NULL,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_suppliers_name UNIQUE (name),
    CONSTRAINT uq_suppliers_email UNIQUE (contact_email),
    CONSTRAINT chk_suppliers_email CHECK (contact_email LIKE '%_@_%._%')
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS
-- ----------------------------------------------------------------------------
CREATE TABLE products (
    product_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sku            VARCHAR(50) NOT NULL,
    name           VARCHAR(180) NOT NULL,
    description    TEXT NULL,
    category_id    INT UNSIGNED NOT NULL,
    supplier_id    INT UNSIGNED NOT NULL,
    unit_price     DECIMAL(10, 2) NOT NULL,
    stock_qty      INT NOT NULL DEFAULT 0,
    reorder_level  INT NOT NULL DEFAULT 10,
    image_url      VARCHAR(500) NULL,
    is_active      TINYINT(1) NOT NULL DEFAULT 1,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT uq_products_sku UNIQUE (sku),
    CONSTRAINT fk_products_category FOREIGN KEY (category_id)
        REFERENCES categories (category_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_products_supplier FOREIGN KEY (supplier_id)
        REFERENCES suppliers (supplier_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_products_price CHECK (unit_price > 0),
    CONSTRAINT chk_products_stock CHECK (stock_qty >= 0),
    CONSTRAINT chk_products_reorder CHECK (reorder_level >= 0),
    CONSTRAINT chk_products_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB;

CREATE INDEX idx_products_category ON products (category_id);
CREATE INDEX idx_products_supplier ON products (supplier_id);
CREATE INDEX idx_products_name ON products (name);
CREATE INDEX idx_products_stock_reorder ON products (stock_qty, reorder_level);

-- ----------------------------------------------------------------------------
-- 5. CARTS (One active cart per customer)
-- ----------------------------------------------------------------------------
CREATE TABLE carts (
    cart_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id  INT UNSIGNED NOT NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT uq_carts_customer UNIQUE (customer_id),
    CONSTRAINT fk_carts_customer FOREIGN KEY (customer_id)
        REFERENCES users (user_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. CART ITEMS (Composite PK: cart_id + product_id)
-- ----------------------------------------------------------------------------
CREATE TABLE cart_items (
    cart_id     INT UNSIGNED NOT NULL,
    product_id  INT UNSIGNED NOT NULL,
    quantity    INT NOT NULL,
    added_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (cart_id, product_id),
    CONSTRAINT fk_cart_items_cart FOREIGN KEY (cart_id)
        REFERENCES carts (cart_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_cart_items_product FOREIGN KEY (product_id)
        REFERENCES products (product_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT chk_cart_items_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. PROMO CODES
-- ----------------------------------------------------------------------------
CREATE TABLE promo_codes (
    promo_code_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code              VARCHAR(40) NOT NULL,
    description       VARCHAR(255) NULL,
    discount_type     ENUM('PERCENT', 'FIXED') NOT NULL,
    discount_value    DECIMAL(10, 2) NOT NULL,
    min_order_amount  DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    max_uses          INT NULL,
    times_used        INT NOT NULL DEFAULT 0,
    expires_at        DATETIME NULL,
    is_active         TINYINT(1) NOT NULL DEFAULT 1,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_promo_codes_code UNIQUE (code),
    CONSTRAINT chk_promo_discount_range CHECK (
        (discount_type = 'PERCENT' AND discount_value > 0 AND discount_value <= 100)
        OR
        (discount_type = 'FIXED' AND discount_value > 0)
    ),
    CONSTRAINT chk_promo_min_order CHECK (min_order_amount >= 0),
    CONSTRAINT chk_promo_max_uses CHECK (max_uses IS NULL OR max_uses > 0),
    CONSTRAINT chk_promo_times_used CHECK (times_used >= 0),
    CONSTRAINT chk_promo_usage_cap CHECK (max_uses IS NULL OR times_used <= max_uses),
    CONSTRAINT chk_promo_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. ORDERS
-- ----------------------------------------------------------------------------
CREATE TABLE orders (
    order_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id       INT UNSIGNED NOT NULL,
    promo_code_id     INT UNSIGNED NULL,
    status            ENUM('PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED')
                      NOT NULL DEFAULT 'PAID',
    subtotal_amount   DECIMAL(10, 2) NOT NULL,
    discount_amount   DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total_amount      DECIMAL(10, 2) GENERATED ALWAYS AS (subtotal_amount - discount_amount) STORED,
    shipping_address  VARCHAR(300) NOT NULL,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id)
        REFERENCES users (user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_orders_promo FOREIGN KEY (promo_code_id)
        REFERENCES promo_codes (promo_code_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_orders_subtotal CHECK (subtotal_amount >= 0),
    CONSTRAINT chk_orders_discount CHECK (discount_amount >= 0 AND discount_amount <= subtotal_amount),
    CONSTRAINT chk_orders_shipping CHECK (CHAR_LENGTH(TRIM(shipping_address)) >= 5)
) ENGINE=InnoDB;

CREATE INDEX idx_orders_customer ON orders (customer_id, created_at);
CREATE INDEX idx_orders_promo ON orders (promo_code_id);
CREATE INDEX idx_orders_status ON orders (status);

-- ----------------------------------------------------------------------------
-- 9. ORDER ITEMS (Snapshot of unit_price at purchase time)
-- ----------------------------------------------------------------------------
CREATE TABLE order_items (
    order_item_id  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id       INT UNSIGNED NOT NULL,
    product_id     INT UNSIGNED NOT NULL,
    quantity       INT NOT NULL,
    unit_price     DECIMAL(10, 2) NOT NULL,

    CONSTRAINT uq_order_items_order_product UNIQUE (order_id, product_id),
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id)
        REFERENCES orders (order_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product FOREIGN KEY (product_id)
        REFERENCES products (product_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_order_items_qty CHECK (quantity > 0),
    CONSTRAINT chk_order_items_price CHECK (unit_price > 0)
) ENGINE=InnoDB;

CREATE INDEX idx_order_items_product ON order_items (product_id);

-- ----------------------------------------------------------------------------
-- 10. PAYMENTS (1:1 with orders)
-- ----------------------------------------------------------------------------
CREATE TABLE payments (
    payment_id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id         INT UNSIGNED NOT NULL,
    payment_method   ENUM('CREDIT_CARD', 'DEBIT_CARD', 'WALLET', 'CASH_ON_DELIVERY') NOT NULL,
    amount           DECIMAL(10, 2) NOT NULL,
    payment_status   ENUM('PENDING', 'COMPLETED', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'COMPLETED',
    transaction_ref  VARCHAR(80) NOT NULL,
    paid_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_payments_order UNIQUE (order_id),
    CONSTRAINT uq_payments_tx_ref UNIQUE (transaction_ref),
    CONSTRAINT fk_payments_order FOREIGN KEY (order_id)
        REFERENCES orders (order_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT chk_payments_amount CHECK (amount >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 11. SUPPLIER ORDERS (Restock Purchase Orders)
-- ----------------------------------------------------------------------------
CREATE TABLE supplier_orders (
    supplier_order_id  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    supplier_id        INT UNSIGNED NOT NULL,
    admin_id           INT UNSIGNED NOT NULL,
    status             ENUM('PENDING', 'RECEIVED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    notes              VARCHAR(500) NULL,
    ordered_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    received_at        TIMESTAMP NULL,

    CONSTRAINT fk_supplier_orders_supplier FOREIGN KEY (supplier_id)
        REFERENCES suppliers (supplier_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_supplier_orders_admin FOREIGN KEY (admin_id)
        REFERENCES users (user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE INDEX idx_supplier_orders_status ON supplier_orders (status, ordered_at);
CREATE INDEX idx_supplier_orders_supplier ON supplier_orders (supplier_id);

-- ----------------------------------------------------------------------------
-- 12. SUPPLIER ORDER ITEMS
-- ----------------------------------------------------------------------------
CREATE TABLE supplier_order_items (
    supplier_order_item_id  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    supplier_order_id       INT UNSIGNED NOT NULL,
    product_id              INT UNSIGNED NOT NULL,
    quantity                INT NOT NULL,
    unit_cost               DECIMAL(10, 2) NOT NULL,

    CONSTRAINT uq_supplier_order_items UNIQUE (supplier_order_id, product_id),
    CONSTRAINT fk_soi_supplier_order FOREIGN KEY (supplier_order_id)
        REFERENCES supplier_orders (supplier_order_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_soi_product FOREIGN KEY (product_id)
        REFERENCES products (product_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_soi_qty CHECK (quantity > 0),
    CONSTRAINT chk_soi_unit_cost CHECK (unit_cost > 0)
) ENGINE=InnoDB;

-- ============================================================================
-- DATABASE TRIGGERS (Enforcing Business Rules at the Database Layer)
-- ============================================================================
DELIMITER $$

-- T1: Validate customer role & promo code rules before creating an order
CREATE TRIGGER trg_orders_before_insert
BEFORE INSERT ON orders
FOR EACH ROW
BEGIN
    DECLARE v_role VARCHAR(20);
    DECLARE v_active TINYINT(1);
    DECLARE v_expires DATETIME;
    DECLARE v_min_order DECIMAL(10, 2);
    DECLARE v_max_uses INT;
    DECLARE v_times_used INT;

    SELECT role INTO v_role FROM users WHERE user_id = NEW.customer_id;
    IF v_role IS NULL OR v_role <> 'CUSTOMER' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only valid CUSTOMER accounts may place orders.';
    END IF;

    IF NEW.promo_code_id IS NOT NULL THEN
        SELECT is_active, expires_at, min_order_amount, max_uses, times_used
        INTO v_active, v_expires, v_min_order, v_max_uses, v_times_used
        FROM promo_codes
        WHERE promo_code_id = NEW.promo_code_id;

        IF v_active IS NULL OR v_active = 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Promo code is inactive or does not exist.';
        END IF;

        IF v_expires IS NOT NULL AND v_expires < CURRENT_TIMESTAMP THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Promo code has expired.';
        END IF;

        IF NEW.subtotal_amount < v_min_order THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Order subtotal does not meet promo code minimum amount.';
        END IF;

        IF v_max_uses IS NOT NULL AND v_times_used >= v_max_uses THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Promo code usage limit has been reached.';
        END IF;
    END IF;
END$$

-- T2: Increment promo code usage counter when an order uses a promo code
CREATE TRIGGER trg_orders_after_insert
AFTER INSERT ON orders
FOR EACH ROW
BEGIN
    IF NEW.promo_code_id IS NOT NULL THEN
        UPDATE promo_codes
        SET times_used = times_used + 1
        WHERE promo_code_id = NEW.promo_code_id;
    END IF;
END$$

-- T3: Prevent reopening a cancelled order
CREATE TRIGGER trg_orders_before_update
BEFORE UPDATE ON orders
FOR EACH ROW
BEGIN
    IF OLD.status = 'CANCELLED' AND NEW.status <> 'CANCELLED' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cancelled orders cannot transition to another status.';
    END IF;
END$$

-- T4: Restore product stock and promo usage if an order is cancelled
CREATE TRIGGER trg_orders_after_update
AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
    IF OLD.status <> 'CANCELLED' AND NEW.status = 'CANCELLED' THEN
        UPDATE products p
        INNER JOIN order_items oi ON oi.product_id = p.product_id
        SET p.stock_qty = p.stock_qty + oi.quantity
        WHERE oi.order_id = NEW.order_id;

        IF NEW.promo_code_id IS NOT NULL THEN
            UPDATE promo_codes
            SET times_used = GREATEST(times_used - 1, 0)
            WHERE promo_code_id = NEW.promo_code_id;
        END IF;
    END IF;
END$$

-- T5: Validate product availability & stock before inserting an order line item
CREATE TRIGGER trg_order_items_before_insert
BEFORE INSERT ON order_items
FOR EACH ROW
BEGIN
    DECLARE v_stock INT;
    DECLARE v_active TINYINT(1);

    SELECT stock_qty, is_active
    INTO v_stock, v_active
    FROM products
    WHERE product_id = NEW.product_id;

    IF v_active IS NULL OR v_active = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot order an inactive or non-existent product.';
    END IF;

    IF v_stock < NEW.quantity THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Insufficient product stock for requested quantity.';
    END IF;
END$$

-- T6: Automatically deduct product stock when an order item is recorded
CREATE TRIGGER trg_order_items_after_insert
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
    UPDATE products
    SET stock_qty = stock_qty - NEW.quantity
    WHERE product_id = NEW.product_id;
END$$

-- T7: Enforce valid admin role when creating a supplier order
CREATE TRIGGER trg_supplier_orders_before_insert
BEFORE INSERT ON supplier_orders
FOR EACH ROW
BEGIN
    DECLARE v_role VARCHAR(20);

    SELECT role INTO v_role FROM users WHERE user_id = NEW.admin_id;
    IF v_role IS NULL OR v_role <> 'ADMIN' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only ADMIN users can place supplier restock orders.';
    END IF;
END$$

-- T7b: Ensure each supplier order item belongs to the supplier on the purchase order
CREATE TRIGGER trg_soi_before_insert
BEFORE INSERT ON supplier_order_items
FOR EACH ROW
BEGIN
    DECLARE v_po_supplier INT UNSIGNED;
    DECLARE v_prod_supplier INT UNSIGNED;

    SELECT supplier_id INTO v_po_supplier
    FROM supplier_orders
    WHERE supplier_order_id = NEW.supplier_order_id;

    SELECT supplier_id INTO v_prod_supplier
    FROM products
    WHERE product_id = NEW.product_id;

    IF v_po_supplier IS NULL OR v_prod_supplier IS NULL OR v_po_supplier <> v_prod_supplier THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Product does not belong to the selected supplier for this order.';
    END IF;
END$$

-- T7c: Ensure payment amount matches the order total_amount
CREATE TRIGGER trg_payments_before_insert
BEFORE INSERT ON payments
FOR EACH ROW
BEGIN
    DECLARE v_order_total DECIMAL(10, 2);

    SELECT total_amount INTO v_order_total
    FROM orders
    WHERE order_id = NEW.order_id;

    IF v_order_total IS NULL OR NEW.amount <> v_order_total THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Payment amount must equal the order total_amount.';
    END IF;
END$$

-- T8: Enforce supplier order state machine and stamp received_at
CREATE TRIGGER trg_supplier_orders_before_update
BEFORE UPDATE ON supplier_orders
FOR EACH ROW
BEGIN
    IF OLD.status <> 'PENDING' AND NEW.status <> OLD.status THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only PENDING supplier orders can change status.';
    END IF;

    IF OLD.status = 'PENDING' AND NEW.status = 'RECEIVED' AND NEW.received_at IS NULL THEN
        SET NEW.received_at = CURRENT_TIMESTAMP;
    END IF;
END$$

-- T9: Automatically increment product stock when a supplier order is confirmed RECEIVED
CREATE TRIGGER trg_supplier_orders_after_update
AFTER UPDATE ON supplier_orders
FOR EACH ROW
BEGIN
    IF OLD.status = 'PENDING' AND NEW.status = 'RECEIVED' THEN
        UPDATE products p
        INNER JOIN supplier_order_items soi ON soi.product_id = p.product_id
        SET p.stock_qty = p.stock_qty + soi.quantity
        WHERE soi.supplier_order_id = NEW.supplier_order_id;
    END IF;
END$$

DELIMITER ;
