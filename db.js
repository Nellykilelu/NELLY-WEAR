import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, "nelly_wear.db");

export const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA foreign_keys = ON;");
db.exec("PRAGMA journal_mode = WAL;");

const MIGRATIONS = [
  {
    name: "001_initial_schema",
    up: `
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        image_url TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        legacy_page TEXT,
        category_id INTEGER NOT NULL REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        price INTEGER NOT NULL CHECK(price >= 0),
        stock INTEGER NOT NULL DEFAULT 15 CHECK(stock >= 0),
        sizes_json TEXT NOT NULL DEFAULT '["One Size"]',
        image_url TEXT NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_ref TEXT NOT NULL UNIQUE,
        idempotency_key TEXT UNIQUE,
        customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        phone TEXT NOT NULL,
        delivery_location TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'M-Pesa',
        payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending', 'unverified', 'paid', 'failed')),
        mpesa_receipt TEXT,
        order_status TEXT NOT NULL DEFAULT 'pending' CHECK(order_status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
        total_amount INTEGER NOT NULL CHECK(total_amount >= 0),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);

      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
        product_name TEXT NOT NULL,
        size TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        unit_price INTEGER NOT NULL CHECK(unit_price >= 0),
        subtotal INTEGER NOT NULL CHECK(subtotal >= 0)
      );

      CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

      CREATE TABLE IF NOT EXISTS sessions (
        sid TEXT PRIMARY KEY,
        role TEXT NOT NULL CHECK(role IN ('customer', 'admin')),
        user_id INTEGER NOT NULL,
        display_name TEXT NOT NULL,
        email TEXT NOT NULL,
        csrf_token TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS contact_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `,
  },
  {
    name: "002_seed_catalog",
    up: `
      INSERT OR IGNORE INTO categories (slug, name, description, image_url) VALUES
        ('women', 'Women''s Wear', 'Explore beautiful dresses, tops, skirts and modern outfits designed to make every woman feel confident.', 'https://africart.s3.us-east-1.amazonaws.com/products/01KKGJQ7QN7NV3XH9W88M36PWB.jpg'),
        ('men', 'Men''s Wear', 'Discover stylish shirts, trousers, jackets and contemporary African-inspired outfits for men.', 'https://flexiafrica.com/cdn/shop/collections/mens-streetwear-912993.png?v=1763957565&width=3840'),
        ('accessories', 'Accessories', 'Complete your look with beautiful handbags, jewellery, beaded accessories and fashionable finishing touches.', 'https://www.luangisa.com/cdn/shop/products/Karungi-Leather-Bag-Model-02-Full-View_700x700.jpg?v=1696793225');

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'elegant-womens-dress', 'dress.html', id, 'Elegant Women''s Dress', 'Add elegance to your wardrobe with this beautiful women''s dress. Suitable for casual outings, special occasions and stylish everyday looks.', 2500, 15, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=600', 1 FROM categories WHERE slug = 'women';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'ladies-fashion-outfit', NULL, id, 'Ladies Fashion Outfit', 'A beautiful modern outfit for a confident look.', 2800, 12, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=600', 0 FROM categories WHERE slug = 'women';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'classic-casual-tshirt', 'tshirt.html', id, 'Classic Casual T-Shirt', 'A comfortable and stylish casual T-shirt suitable for everyday wear. Simple, fashionable and easy to match.', 1200, 25, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600', 1 FROM categories WHERE slug = 'men';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'classic-blue-jeans', 'jeans.html', id, 'Classic Blue Jeans', 'Stylish classic blue jeans designed for comfort and everyday fashion. Perfect for casual outfits.', 2000, 20, '["28","30","32","34","36"]', 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=600', 1 FROM categories WHERE slug = 'men';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'stylish-jacket', 'jacket.html', id, 'Stylish Jacket', 'Complete your look with this stylish jacket. A versatile wardrobe piece for casual outings and everyday fashion.', 3500, 10, '["Small","Medium","Large","XL"]', 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600', 1 FROM categories WHERE slug = 'men';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'african-style-necklace', NULL, id, 'African Style Necklace', 'A beautiful statement necklace to complete your outfit.', 850, 30, '["One Size"]', 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=600', 0 FROM categories WHERE slug = 'accessories';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'elegant-fashion-handbag', NULL, id, 'Elegant Fashion Handbag', 'A stylish handbag for everyday use and special occasions.', 2200, 14, '["One Size"]', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600', 0 FROM categories WHERE slug = 'accessories';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'fashion-earrings', NULL, id, 'Fashion Earrings', 'Beautiful earrings to add a special touch to your look.', 650, 35, '["One Size"]', 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=600', 0 FROM categories WHERE slug = 'accessories';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'beaded-fashion-bracelet', NULL, id, 'Beaded Fashion Bracelet', 'A colourful bracelet inspired by African jewellery styles.', 500, 40, '["One Size"]', 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=600', 0 FROM categories WHERE slug = 'accessories';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'classic-wristwatch', NULL, id, 'Classic Wristwatch', 'A timeless accessory for a polished appearance.', 1500, 18, '["One Size"]', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600', 0 FROM categories WHERE slug = 'accessories';

      INSERT OR IGNORE INTO products (slug, legacy_page, category_id, name, description, price, stock, sizes_json, image_url, featured)
      SELECT 'stylish-sunglasses', NULL, id, 'Stylish Sunglasses', 'Fashionable sunglasses to complete your everyday style.', 1000, 22, '["One Size"]', 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=600', 0 FROM categories WHERE slug = 'accessories';
    `,
  },
];

export function runMigrations() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const appliedRows = db.prepare("SELECT name FROM migrations").all();
  const applied = new Set(appliedRows.map((r) => r.name));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.name)) continue;
    db.exec("BEGIN");
    try {
      db.exec(migration.up);
      db.prepare("INSERT INTO migrations (name) VALUES (?)").run(migration.name);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
}

export function withTransaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

runMigrations();
