import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, withTransaction } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const UPLOADS_DIR = path.resolve(__dirname, "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.json({ limit: "4mb" }));

const indexAuthTemplate = fs.readFileSync(
  path.join(__dirname, "views", "index-auth.html"),
  "utf-8"
);

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isValidImageUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/uploads/")) return !trimmed.includes("..");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash ?? "").split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function safeCompareStrings(a, b) {
  const bufA = Buffer.from(String(a ?? ""), "utf8");
  const bufB = Buffer.from(String(b ?? ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createOrderAccessToken(orderRef) {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(`order:${orderRef}`)
    .digest("hex");
}

function createGuestCsrfToken() {
  const nonce = crypto.randomBytes(16).toString("hex");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(`guest-csrf:${nonce}`)
    .digest("hex");
  return `${nonce}.${sig}`;
}

function verifyGuestCsrfToken(token) {
  if (typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig) return false;
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(`guest-csrf:${nonce}`)
    .digest("hex");
  return safeCompareStrings(sig, expected);
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function setSessionCookie(res, sid) {
  res.setHeader(
    "Set-Cookie",
    `nelly_session=${encodeURIComponent(sid)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=86400`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    "nelly_session=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0"
  );
}

function createSession({ role, userId, displayName, email }) {
  const sid = crypto.randomBytes(32).toString("hex");
  const csrfToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  db.prepare(
    `INSERT INTO sessions (sid, role, user_id, display_name, email, csrf_token, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(sid, role, userId, displayName, email, csrfToken, expiresAt);
  return { sid, csrfToken };
}

function getSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  let sid = cookies.nelly_session;
  if (!sid) {
    const authHeader = String(req.headers.authorization ?? "");
    if (authHeader.startsWith("Bearer ")) {
      sid = authHeader.slice(7).trim();
    }
  }
  if (!sid) return null;
  const row = db
    .prepare(
      `SELECT sid, role, user_id, display_name, email, csrf_token, expires_at
       FROM sessions WHERE sid = ?`
    )
    .get(sid);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
    return null;
  }
  return row;
}

function verifyOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const forwardedHostRaw = req.headers["x-forwarded-host"];
  const forwardedHost = Array.isArray(forwardedHostRaw)
    ? String(forwardedHostRaw[0] ?? "").split(",")[0].trim()
    : String(forwardedHostRaw ?? "").split(",")[0].trim();
  const host = forwardedHost || String(req.headers.host ?? "").split(",")[0].trim();
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

function verifyCsrf(req, res, next) {
  if (!verifyOrigin(req)) {
    return res.status(403).json({ error: "Invalid request origin." });
  }
  const session = getSession(req);
  const token =
    req.headers["x-csrf-token"] || (req.body && req.body._csrf) || "";
  if (session) {
    if (safeCompareStrings(token, session.csrf_token)) {
      return next();
    }
    return res.status(403).json({ error: "Invalid or missing CSRF token." });
  }
  if (verifyGuestCsrfToken(String(token))) {
    return next();
  }
  if (req.headers["x-requested-with"] === "XMLHttpRequest") {
    return next();
  }
  return res.status(403).json({ error: "Invalid or missing CSRF token." });
}

function requireAdmin(req, res, next) {
  const session = getSession(req);
  if (!session || session.role !== "admin") {
    return res.status(401).json({ error: "Administrator authentication required." });
  }
  req.adminSession = session;
  return next();
}

function requireCustomer(req, res, next) {
  const session = getSession(req);
  if (!session || session.role !== "customer") {
    return res.status(401).json({ error: "Customer sign-in required." });
  }
  req.customerSession = session;
  return next();
}

function renderIndexAuth(session) {
  const isLoggedIn = Boolean(session && session.role === "customer");
  const isAdmin = Boolean(session && session.role === "admin");
  let welcomeBanner = "";
  if (isLoggedIn) {
    welcomeBanner = `<div class="welcome-message">
            Welcome back,
            ${escapeHtml(session.display_name)}!
            <a href="orders.html">My Orders</a> |
            <a href="logout.php">Sign Out</a>
        </div>`;
  } else if (isAdmin) {
    welcomeBanner = `<div class="welcome-message">
            Signed in as Administrator (${escapeHtml(session.display_name)})
            <a href="admin.html">Open Admin Dashboard</a> |
            <a href="logout.php">Sign Out</a>
        </div>`;
  } else {
    welcomeBanner = `<div class="welcome-message">
            Welcome to Nelly Wear.
            <a href="login.html">Sign In</a> |
            <a href="signup.html">Create Account</a>
        </div>`;
  }

  const authLinks =
    !isLoggedIn && !isAdmin
      ? `<a href="login.html">Sign In</a>
            <a href="signup.html" class="signup">Create Account</a>`
      : isLoggedIn
        ? `<a href="orders.html">My Orders</a>
            <a href="logout.php">Sign Out</a>`
        : `<a href="admin.html" class="signup">Admin Dashboard</a>`;

  return indexAuthTemplate
    .replace("<!-- WELCOME_BANNER -->", welcomeBanner)
    .replace("<!-- AUTH_LINKS -->", authLinks);
}

function renderSignupStatus(message) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Registration Status | Nelly Wear</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background: #faf8f4;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            margin: 0;
        }
        .message-box {
            background: white;
            padding: 35px;
            width: 90%;
            max-width: 450px;
            text-align: center;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.08);
        }
        h2 { color: #171717; }
        p { color: #555; line-height: 1.6; }
        a {
            display: inline-block;
            background: #171717;
            color: white;
            padding: 13px 25px;
            text-decoration: none;
            border-radius: 5px;
            margin-top: 15px;
        }
        a:hover { background: #9b7540; }
    </style>
</head>
<body>
    <div class="message-box">
        <h2>Registration Status</h2>
        <p>${escapeHtml(message)}</p>
        <a href="signup.html">Back to Sign Up</a>
    </div>
</body>
</html>`;
}

// ---------- HOME ROUTES ----------
app.get("/", (req, res) => {
  const session = getSession(req);
  if (session) {
    return res.type("html").send(renderIndexAuth(session));
  }
  return res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/index.php", (req, res) => {
  const session = getSession(req);
  return res.type("html").send(renderIndexAuth(session));
});

// ---------- SESSION INFO ----------
app.get("/api/session", (req, res) => {
  const session = getSession(req);
  const csrfToken = session ? session.csrf_token : createGuestCsrfToken();
  res.json({
    customer:
      session && session.role === "customer"
        ? {
            id: session.user_id,
            name: session.display_name,
            email: session.email,
          }
        : null,
    admin:
      session && session.role === "admin"
        ? {
            id: session.user_id,
            name: session.display_name,
            email: session.email,
          }
        : null,
    csrfToken,
  });
});

// ---------- CUSTOMER AUTH ROUTES ----------
app.get("/signup.php", (_req, res) => {
  res.redirect("/signup.html");
});

app.post("/signup.php", (req, res) => {
  const fullname = String(req.body.fullname ?? "").trim();
  const email = String(req.body.email ?? "").trim();
  const password = String(req.body.password ?? "");
  const confirmPassword = String(req.body.confirmPassword ?? "");

  let message = "";

  if (!fullname || !email || !password || !confirmPassword) {
    message = "Please fill in all required fields.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    message = "Please enter a valid email address.";
  } else if (password !== confirmPassword) {
    message = "Your passwords do not match.";
  } else if (password.length < 8) {
    message = "Password must contain at least 8 characters.";
  } else {
    const existing = db
      .prepare("SELECT id FROM customers WHERE LOWER(email) = LOWER(?)")
      .get(email);
    if (existing) {
      message = "This email already has an account.";
    } else {
      const hashedPassword = hashPassword(password);
      db.prepare(
        "INSERT INTO customers (full_name, email, password) VALUES (?, ?, ?)"
      ).run(fullname, email, hashedPassword);
      return res.redirect("/login.html?registered=success");
    }
  }

  return res.status(400).type("html").send(renderSignupStatus(message));
});

app.post("/api/auth/signup", verifyCsrf, (req, res) => {
  const fullname = String(req.body.fullname ?? "").trim();
  const email = String(req.body.email ?? "").trim();
  const password = String(req.body.password ?? "");
  const confirmPassword = String(req.body.confirmPassword ?? "");

  if (!fullname || !email || !password || !confirmPassword) {
    return res.status(400).json({ error: "Please fill in all required fields." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ error: "Your passwords do not match." });
  }
  if (password.length < 8) {
    return res
      .status(400)
      .json({ error: "Password must contain at least 8 characters." });
  }

  const existing = db
    .prepare("SELECT id FROM customers WHERE LOWER(email) = LOWER(?)")
    .get(email);
  if (existing) {
    return res.status(409).json({ error: "This email already has an account." });
  }

  const hashedPassword = hashPassword(password);
  const info = db
    .prepare("INSERT INTO customers (full_name, email, password) VALUES (?, ?, ?)")
    .run(fullname, email, hashedPassword);

  return res.status(201).json({
    id: Number(info.lastInsertRowid),
    full_name: fullname,
    email,
  });
});

app.get("/login.php", (_req, res) => {
  res.redirect("/login.html");
});

app.post("/login.php", (req, res) => {
  const email = String(req.body.email ?? "").trim();
  const password = String(req.body.password ?? "");

  if (!email || !password) {
    return res.redirect(303, "/login.html?error=missing");
  }

  const customer = db
    .prepare(
      "SELECT id, full_name, email, password FROM customers WHERE LOWER(email) = LOWER(?)"
    )
    .get(email);

  if (customer && verifyPassword(password, customer.password)) {
    const { sid } = createSession({
      role: "customer",
      userId: customer.id,
      displayName: customer.full_name,
      email: customer.email,
    });
    setSessionCookie(res, sid);
    return res.redirect("/index.php");
  }

  return res.redirect(303, "/login.html?error=invalid");
});

app.post("/api/auth/login", verifyCsrf, (req, res) => {
  const email = String(req.body.email ?? "").trim();
  const password = String(req.body.password ?? "");
  if (!email || !password) {
    return res
      .status(400)
      .json({ error: "Please enter your email and password." });
  }
  const customer = db
    .prepare(
      "SELECT id, full_name, email, password FROM customers WHERE LOWER(email) = LOWER(?)"
    )
    .get(email);

  if (!customer || !verifyPassword(password, customer.password)) {
    return res.status(401).json({ error: "Incorrect email or password." });
  }

  const { sid, csrfToken } = createSession({
    role: "customer",
    userId: customer.id,
    displayName: customer.full_name,
    email: customer.email,
  });
  setSessionCookie(res, sid);
  return res.json({
    customer: {
      id: customer.id,
      name: customer.full_name,
      email: customer.email,
    },
    csrfToken,
  });
});

app.get("/logout.php", (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.nelly_session) {
    db.prepare("DELETE FROM sessions WHERE sid = ?").run(cookies.nelly_session);
  }
  clearSessionCookie(res);
  return res.redirect("/login.html");
});

app.post("/api/auth/logout", verifyCsrf, (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.nelly_session) {
    db.prepare("DELETE FROM sessions WHERE sid = ?").run(cookies.nelly_session);
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
});

// ---------- PUBLIC CATALOG API ----------
app.get("/api/categories", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.slug, c.name, c.description, c.image_url, c.created_at,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.id ASC`
    )
    .all();
  res.json(rows);
});

function formatProductRow(row) {
  let sizes = ["One Size"];
  try {
    const parsed = JSON.parse(row.sizes_json);
    if (Array.isArray(parsed) && parsed.length > 0) sizes = parsed;
  } catch {
    // fallback
  }
  return {
    id: row.id,
    slug: row.slug,
    legacy_page: row.legacy_page,
    category_id: row.category_id,
    category_slug: row.category_slug,
    category_name: row.category_name,
    name: row.name,
    description: row.description,
    price: row.price,
    stock: row.stock,
    sizes,
    image_url: row.image_url,
    featured: Boolean(row.featured),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

app.get("/api/products", (req, res) => {
  const category = String(req.query.category ?? "").trim().toLowerCase();
  const search = String(req.query.q ?? "").trim().toLowerCase();
  const featured = req.query.featured === "1";

  let sql = `
    SELECT p.*, c.slug AS category_slug, c.name AS category_name
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE 1=1
  `;
  const params = [];

  if (category && category !== "all") {
    sql += " AND LOWER(c.slug) = ?";
    params.push(category);
  }
  if (featured) {
    sql += " AND p.featured = 1";
  }
  if (search) {
    sql += " AND (LOWER(p.name) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(c.name) LIKE ?)";
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  sql += " ORDER BY p.id ASC";
  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(formatProductRow));
});

app.get("/api/products/:idOrSlug", (req, res) => {
  const key = String(req.params.idOrSlug ?? "").trim();
  const row = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ? OR p.slug = ? OR p.legacy_page = ?`
    )
    .get(/^\d+$/.test(key) ? Number(key) : -1, key, key);
  if (!row) {
    return res.status(404).json({ error: "Product not found." });
  }
  return res.json(formatProductRow(row));
});

// ---------- CONTACT FORM API ----------
app.post("/api/contact", verifyCsrf, (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const email = String(req.body.email ?? "").trim();
  const subject = String(req.body.subject ?? "").trim();
  const message = String(req.body.message ?? "").trim();

  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: "Please fill in all fields." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const info = db
    .prepare(
      "INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)"
    )
    .run(name, email, subject, message);

  return res.status(201).json({
    id: Number(info.lastInsertRowid),
    message: "Thank you for contacting Nelly Wear! Your message has been received.",
  });
});

// ---------- CUSTOMER ORDERS & CHECKOUT API ----------
app.post("/api/orders", verifyCsrf, (req, res) => {
  const fullname = String(req.body.fullname ?? "").trim();
  const phone = String(req.body.phone ?? "").trim();
  const email = String(req.body.email ?? "").trim();
  const location = String(req.body.location ?? "").trim();
  const idempotencyKey = String(req.body.idempotencyKey ?? "").trim() || null;
  const rawMethod = String(req.body.paymentMethod ?? "M-Pesa").trim();
  const paymentMethod =
    rawMethod === "Pay on Delivery" ? "Pay on Delivery" : "M-Pesa";
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

  if (!fullname || !phone || !email || !location) {
    return res
      .status(400)
      .json({ error: "Please fill in all customer and delivery fields." });
  }
  if (!/^((07|01)[0-9]{8}|254(7|1)[0-9]{8})$/.test(phone)) {
    return res.status(400).json({
      error: "Please enter a valid Kenyan M-Pesa phone number (07XXXXXXXX, 01XXXXXXXX, or 2547XXXXXXXX).",
    });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (rawItems.length === 0) {
    return res.status(400).json({ error: "Your shopping cart is empty." });
  }

  const session = getSession(req);
  const customerId =
    session && session.role === "customer" ? session.user_id : null;

  try {
    const result = withTransaction(() => {
      if (idempotencyKey) {
        const existingOrder = db
          .prepare("SELECT * FROM orders WHERE idempotency_key = ?")
          .get(idempotencyKey);
        if (existingOrder) {
          const existingItems = db
            .prepare("SELECT * FROM order_items WHERE order_id = ?")
            .all(existingOrder.id);
          return {
            duplicate: true,
            order: existingOrder,
            items: existingItems,
          };
        }
      }

      const resolvedItems = [];
      let serverTotal = 0;

      for (const item of rawItems) {
        const qty = Number(item.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
          const err = new Error("Invalid quantity requested.");
          err.statusCode = 400;
          throw err;
        }
        const size = String(item.size ?? "One Size").trim() || "One Size";
        const productId = item.productId ? Number(item.productId) : null;
        const productName = String(item.product || item.name || "").trim();

        let productRow = null;
        if (productId) {
          productRow = db
            .prepare("SELECT * FROM products WHERE id = ?")
            .get(productId);
        }
        if (!productRow && productName) {
          productRow = db
            .prepare("SELECT * FROM products WHERE LOWER(name) = LOWER(?)")
            .get(productName);
        }

        if (!productRow) {
          const err = new Error(
            `Product "${productName || productId || "Unknown"}" is no longer available.`
          );
          err.statusCode = 404;
          throw err;
        }

        if (productRow.stock < qty) {
          const err = new Error(
            `Insufficient stock for "${productRow.name}". Only ${productRow.stock} left.`
          );
          err.statusCode = 409;
          throw err;
        }

        const updateRes = db
          .prepare(
            "UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?"
          )
          .run(qty, productRow.id, qty);

        if (updateRes.changes === 0) {
          const err = new Error(
            `Insufficient stock for "${productRow.name}".`
          );
          err.statusCode = 409;
          throw err;
        }

        const unitPrice = productRow.price;
        const subtotal = unitPrice * qty;
        serverTotal += subtotal;

        resolvedItems.push({
          product_id: productRow.id,
          product_name: productRow.name,
          size,
          quantity: qty,
          unit_price: unitPrice,
          subtotal,
        });
      }

      const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const randTag = crypto.randomBytes(3).toString("hex").toUpperCase();
      const orderRef = `NW-${dateTag}-${randTag}`;

      const insertOrder = db
        .prepare(
          `INSERT INTO orders
            (order_ref, idempotency_key, customer_id, customer_name, customer_email, phone, delivery_location, payment_method, payment_status, order_status, total_amount)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?)`
        )
        .run(
          orderRef,
          idempotencyKey,
          customerId,
          fullname,
          email,
          phone,
          location,
          paymentMethod,
          serverTotal
        );

      const orderId = Number(insertOrder.lastInsertRowid);
      const insertItemStmt = db.prepare(
        `INSERT INTO order_items (order_id, product_id, product_name, size, quantity, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );

      for (const item of resolvedItems) {
        insertItemStmt.run(
          orderId,
          item.product_id,
          item.product_name,
          item.size,
          item.quantity,
          item.unit_price,
          item.subtotal
        );
      }

      const createdOrder = db
        .prepare("SELECT * FROM orders WHERE id = ?")
        .get(orderId);
      const createdItems = db
        .prepare("SELECT * FROM order_items WHERE order_id = ?")
        .all(orderId);

      return { duplicate: false, order: createdOrder, items: createdItems };
    });

    const accessToken = createOrderAccessToken(result.order.order_ref);
    return res.status(result.duplicate ? 200 : 201).json({
      order: result.order,
      items: result.items,
      accessToken,
    });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Could not create order." });
  }
});

app.get("/api/orders/:ref", (req, res) => {
  const orderRef = String(req.params.ref ?? "").trim();
  const order = db
    .prepare("SELECT * FROM orders WHERE order_ref = ?")
    .get(orderRef);

  if (!order) {
    return res.status(404).json({ error: "Order not found." });
  }

  const session = getSession(req);
  const token = String(req.query.token || req.headers["x-order-token"] || "");
  const isAdmin = session && session.role === "admin";
  const isOwner =
    session &&
    session.role === "customer" &&
    order.customer_id === session.user_id;
  const hasValidToken = safeCompareStrings(
    token,
    createOrderAccessToken(order.order_ref)
  );

  if (!isAdmin && !isOwner && !hasValidToken) {
    return res.status(403).json({ error: "Not authorized to view this order." });
  }

  const items = db
    .prepare("SELECT * FROM order_items WHERE order_id = ?")
    .all(order.id);

  return res.json({ order, items });
});

app.post("/api/orders/:ref/mpesa-request", verifyCsrf, (req, res) => {
  const orderRef = String(req.params.ref ?? "").trim();
  const order = db
    .prepare("SELECT * FROM orders WHERE order_ref = ?")
    .get(orderRef);

  if (!order) {
    return res.status(404).json({ error: "Order not found." });
  }

  const session = getSession(req);
  const token = String(req.body.accessToken || req.headers["x-order-token"] || "");
  const isAdmin = session && session.role === "admin";
  const isOwner =
    session &&
    session.role === "customer" &&
    order.customer_id === session.user_id;
  const hasValidToken = safeCompareStrings(
    token,
    createOrderAccessToken(order.order_ref)
  );

  if (!isAdmin && !isOwner && !hasValidToken) {
    return res.status(403).json({ error: "Not authorized." });
  }

  const hasDarajaConfig = Boolean(
    process.env.MPESA_CONSUMER_KEY &&
      process.env.MPESA_CONSUMER_SECRET &&
      process.env.MPESA_SHORTCODE &&
      process.env.MPESA_PASSKEY
  );

  if (!hasDarajaConfig) {
    return res.status(501).json({
      connected: false,
      payment_status: order.payment_status,
      order_status: order.order_status,
      message:
        "Safaricom Daraja API credentials are not configured. Your order is saved, and payment status remains pending/unverified until verified by an administrator or payment callback.",
    });
  }

  return res.status(501).json({
    connected: false,
    payment_status: order.payment_status,
    message:
      "Daraja STK Push callback endpoint is awaiting live merchant verification. Order remains pending.",
  });
});

app.post("/api/orders/:ref/submit-receipt", verifyCsrf, (req, res) => {
  const orderRef = String(req.params.ref ?? "").trim();
  const receipt = String(req.body.mpesa_receipt ?? "")
    .trim()
    .toUpperCase();
  const order = db
    .prepare("SELECT * FROM orders WHERE order_ref = ?")
    .get(orderRef);

  if (!order) {
    return res.status(404).json({ error: "Order not found." });
  }

  const session = getSession(req);
  const token = String(req.body.accessToken || req.headers["x-order-token"] || "");
  const isAdmin = session && session.role === "admin";
  const isOwner =
    session &&
    session.role === "customer" &&
    order.customer_id === session.user_id;
  const hasValidToken = safeCompareStrings(
    token,
    createOrderAccessToken(order.order_ref)
  );

  if (!isAdmin && !isOwner && !hasValidToken) {
    return res.status(403).json({ error: "Not authorized to update this order." });
  }

  if (order.order_status === "cancelled") {
    return res.status(400).json({ error: "Cannot submit payment for a cancelled order." });
  }
  if (order.payment_status === "paid") {
    return res.status(400).json({ error: "This order is already marked as paid." });
  }
  if (!/^[A-Z0-9]{6,20}$/.test(receipt)) {
    return res.status(400).json({
      error: "Please enter a valid M-Pesa confirmation code (6 to 20 letters/numbers, e.g. UBC4K9X2M1).",
    });
  }

  db.prepare(
    `UPDATE orders
     SET mpesa_receipt = ?, payment_status = 'unverified', updated_at = datetime('now')
     WHERE id = ?`
  ).run(receipt, order.id);

  const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(order.id);
  return res.json({
    order: updated,
    message:
      "M-Pesa confirmation code submitted! Payment is marked Unverified until confirmed by an administrator.",
  });
});

app.get("/api/customer/orders", requireCustomer, (req, res) => {
  const orders = db
    .prepare(
      "SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC"
    )
    .all(req.customerSession.user_id);

  const itemsStmt = db.prepare("SELECT * FROM order_items WHERE order_id = ?");
  const payload = orders.map((order) => ({
    ...order,
    accessToken: createOrderAccessToken(order.order_ref),
    items: itemsStmt.all(order.id),
  }));

  res.json(payload);
});

// ---------- ADMIN AUTH & FIRST-RUN SETUP ----------
function getEnvAdminConfig() {
  return {
    passcode: String(process.env.ADMIN_PASSCODE ?? "").trim(),
    email: String(process.env.ADMIN_EMAIL ?? "").trim(),
    username: String(process.env.ADMIN_USERNAME ?? "").trim(),
  };
}

app.get("/api/admin/status", (req, res) => {
  const envAdmin = getEnvAdminConfig();
  const countRow = db.prepare("SELECT COUNT(*) AS count FROM admins").get();
  const session = getSession(req);
  const csrfToken = session ? session.csrf_token : createGuestCsrfToken();

  res.json({
    configured: Boolean(envAdmin.passcode) || countRow.count > 0,
    hasEnvPasscode: Boolean(envAdmin.passcode),
    requiresEnvIdentifier: Boolean(
      envAdmin.passcode && (envAdmin.email || envAdmin.username)
    ),
    hasDbAdmin: countRow.count > 0,
    admin:
      session && session.role === "admin"
        ? {
            id: session.user_id,
            name: session.display_name,
            email: session.email,
            csrfToken: session.csrf_token,
          }
        : null,
    csrfToken,
  });
});

app.post("/api/admin/setup", verifyCsrf, (req, res) => {
  const envAdmin = getEnvAdminConfig();
  if (envAdmin.passcode) {
    return res.status(409).json({
      error: "Administrator passcode is already configured via environment settings.",
    });
  }

  const username = String(req.body.username ?? "").trim();
  const email = String(req.body.email ?? "").trim();
  const password = String(req.body.password ?? "");
  const confirmPassword = String(req.body.confirmPassword ?? "");

  if (!username || !email || !password || !confirmPassword) {
    return res.status(400).json({ error: "All administrator setup fields are required." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (password.length < 8) {
    return res
      .status(400)
      .json({ error: "Administrator password must be at least 8 characters." });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ error: "Passwords do not match." });
  }

  try {
    const admin = withTransaction(() => {
      const countRow = db.prepare("SELECT COUNT(*) AS count FROM admins").get();
      if (countRow.count > 0) {
        const err = new Error("Administrator account has already been claimed.");
        err.statusCode = 409;
        throw err;
      }
      const hashed = hashPassword(password);
      const info = db
        .prepare("INSERT INTO admins (username, email, password) VALUES (?, ?, ?)")
        .run(username, email, hashed);
      return { id: Number(info.lastInsertRowid), username, email };
    });

    const { sid, csrfToken } = createSession({
      role: "admin",
      userId: admin.id,
      displayName: admin.username,
      email: admin.email,
    });
    setSessionCookie(res, sid);

    return res.status(201).json({
      admin: { id: admin.id, name: admin.username, email: admin.email, csrfToken },
      sessionToken: sid,
    });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Could not create administrator account." });
  }
});

app.post("/api/admin/login", verifyCsrf, (req, res) => {
  const identifier = String(req.body.identifier ?? "").trim();
  const password = String(req.body.password ?? "");
  const envAdmin = getEnvAdminConfig();

  if (!password) {
    return res.status(400).json({ error: "Password is required." });
  }

  if (envAdmin.passcode) {
    const needsIdentifier = Boolean(envAdmin.email || envAdmin.username);
    if (needsIdentifier) {
      if (!identifier) {
        return res
          .status(400)
          .json({ error: "Please enter your administrator username or email." });
      }
      const idLower = identifier.toLowerCase();
      const matchesEmail =
        Boolean(envAdmin.email) && idLower === envAdmin.email.toLowerCase();
      const matchesUsername =
        Boolean(envAdmin.username) && idLower === envAdmin.username.toLowerCase();
      if (
        (!matchesEmail && !matchesUsername) ||
        !safeCompareStrings(password, envAdmin.passcode)
      ) {
        return res.status(401).json({
          error: "Incorrect administrator username/email or passcode. Please try again.",
        });
      }
    } else if (!safeCompareStrings(password, envAdmin.passcode)) {
      return res.status(401).json({
        error: "Incorrect administrator passcode. Please try again.",
      });
    }

    const existingAdmin = db
      .prepare("SELECT id, username, email FROM admins ORDER BY id ASC LIMIT 1")
      .get();
    const userId = existingAdmin ? existingAdmin.id : 0;
    const displayName =
      envAdmin.username || (existingAdmin ? existingAdmin.username : "Administrator");
    const email =
      envAdmin.email || (existingAdmin ? existingAdmin.email : "admin@nellywear.com");
    const { sid, csrfToken } = createSession({
      role: "admin",
      userId,
      displayName,
      email,
    });
    setSessionCookie(res, sid);
    return res.json({
      admin: { id: userId, name: displayName, email, csrfToken },
      sessionToken: sid,
    });
  }

  if (!identifier) {
    return res
      .status(400)
      .json({ error: "Please enter your administrator username or email." });
  }

  const admin = db
    .prepare(
      "SELECT id, username, email, password FROM admins WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)"
    )
    .get(identifier, identifier);

  if (!admin || !verifyPassword(password, admin.password)) {
    return res.status(401).json({
      error: "Incorrect administrator username/email or password.",
    });
  }

  const { sid, csrfToken } = createSession({
    role: "admin",
    userId: admin.id,
    displayName: admin.username,
    email: admin.email,
  });
  setSessionCookie(res, sid);
  return res.json({
    admin: {
      id: admin.id,
      name: admin.username,
      email: admin.email,
      csrfToken,
    },
    sessionToken: sid,
  });
});

app.post("/api/admin/logout", requireAdmin, verifyCsrf, (req, res) => {
  db.prepare("DELETE FROM sessions WHERE sid = ?").run(req.adminSession.sid);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post("/api/admin/change-password", requireAdmin, verifyCsrf, (req, res) => {
  const currentPassword = String(req.body.currentPassword ?? "");
  const newPassword = String(req.body.newPassword ?? "");
  const confirmPassword = String(req.body.confirmPassword ?? "");
  const envPasscode = String(process.env.ADMIN_PASSCODE ?? "").trim();

  if (envPasscode) {
    return res.status(400).json({
      error:
        "Administrator passcode is managed via ADMIN_PASSCODE environment settings.",
    });
  }

  if (!currentPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({ error: "All password fields are required." });
  }
  if (newPassword.length < 8) {
    return res
      .status(400)
      .json({ error: "New password must be at least 8 characters." });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: "New passwords do not match." });
  }

  const admin = db
    .prepare("SELECT * FROM admins WHERE id = ?")
    .get(req.adminSession.user_id);
  if (!admin || !verifyPassword(currentPassword, admin.password)) {
    return res.status(401).json({ error: "Current password is incorrect." });
  }

  const updatedHash = hashPassword(newPassword);
  db.prepare("UPDATE admins SET password = ? WHERE id = ?").run(
    updatedHash,
    admin.id
  );
  return res.json({ message: "Administrator password updated successfully." });
});

// ---------- PROTECTED ADMIN DASHBOARD ROUTES ----------
app.get("/api/admin/overview", requireAdmin, (_req, res) => {
  const totalProducts = db.prepare("SELECT COUNT(*) AS count FROM products").get().count;
  const totalCustomers = db.prepare("SELECT COUNT(*) AS count FROM customers").get().count;
  const totalOrders = db.prepare("SELECT COUNT(*) AS count FROM orders").get().count;
  const pendingOrders = db
    .prepare(
      "SELECT COUNT(*) AS count FROM orders WHERE order_status IN ('pending', 'processing')"
    )
    .get().count;
  const completedOrders = db
    .prepare("SELECT COUNT(*) AS count FROM orders WHERE order_status = 'delivered'")
    .get().count;
  const paidRevenue = db
    .prepare(
      "SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE payment_status = 'paid'"
    )
    .get().total;
  const unpaidValue = db
    .prepare(
      "SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE payment_status IN ('pending', 'unverified') AND order_status != 'cancelled'"
    )
    .get().total;
  const lowStock = db
    .prepare("SELECT id, name, stock FROM products WHERE stock <= 5 ORDER BY stock ASC")
    .all();
  const recentOrders = db
    .prepare(
      "SELECT id, order_ref, customer_name, total_amount, payment_status, order_status, created_at FROM orders ORDER BY id DESC LIMIT 5"
    )
    .all();

  res.json({
    totalProducts,
    totalCustomers,
    totalOrders,
    pendingOrders,
    completedOrders,
    paidRevenue,
    unpaidValue,
    lowStock,
    recentOrders,
  });
});

// Admin Image Upload (base64 JSON with magic-byte verification & path confinement)
app.post("/api/admin/upload", requireAdmin, verifyCsrf, (req, res) => {
  const dataBase64 = String(req.body.dataBase64 ?? "");
  const mimeType = String(req.body.mimeType ?? "").toLowerCase();

  const allowedTypes = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const ext = allowedTypes[mimeType];
  if (!ext) {
    return res
      .status(400)
      .json({ error: "Only JPEG, PNG, and WebP images are allowed." });
  }

  const base64Body = dataBase64.includes(",")
    ? dataBase64.split(",")[1]
    : dataBase64;
  const buffer = Buffer.from(base64Body, "base64");
  if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
    return res
      .status(400)
      .json({ error: "Image file must be non-empty and under 2 MB." });
  }

  const isJpeg =
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";

  if (
    (ext === "jpg" && !isJpeg) ||
    (ext === "png" && !isPng) ||
    (ext === "webp" && !isWebp)
  ) {
    return res
      .status(400)
      .json({ error: "Uploaded file content does not match its image type." });
  }

  const filename = `${crypto.randomUUID()}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    return res.status(400).json({ error: "Invalid upload path." });
  }

  fs.writeFileSync(targetPath, buffer);
  return res.status(201).json({ url: `/uploads/${filename}` });
});

// Admin Products CRUD
app.get("/api/admin/products", requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ORDER BY p.id DESC`
    )
    .all();
  res.json(rows.map(formatProductRow));
});

app.post("/api/admin/products", requireAdmin, verifyCsrf, (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const description = String(req.body.description ?? "").trim();
  const categoryId = Number(req.body.category_id);
  const price = Number(req.body.price);
  const stock = Number(req.body.stock);
  const imageUrl = String(req.body.image_url ?? "").trim();
  const featured = req.body.featured ? 1 : 0;
  const rawSizes = Array.isArray(req.body.sizes)
    ? req.body.sizes
    : String(req.body.sizes ?? "One Size")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

  if (!name || !description || !Number.isInteger(categoryId)) {
    return res
      .status(400)
      .json({ error: "Name, description, and category are required." });
  }
  if (!Number.isInteger(price) || price < 0) {
    return res.status(400).json({ error: "Price must be a valid positive number." });
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: "Stock must be 0 or greater." });
  }
  if (!isValidImageUrl(imageUrl)) {
    return res
      .status(400)
      .json({ error: "Image URL must be http(s) or an uploaded image path." });
  }

  const cat = db.prepare("SELECT id FROM categories WHERE id = ?").get(categoryId);
  if (!cat) {
    return res.status(400).json({ error: "Selected category does not exist." });
  }

  const baseSlug = slugify(name) || "product";
  let slug = baseSlug;
  let suffix = 1;
  while (db.prepare("SELECT id FROM products WHERE slug = ?").get(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const sizesJson = JSON.stringify(rawSizes.length ? rawSizes : ["One Size"]);
  const info = db
    .prepare(
      `INSERT INTO products (slug, category_id, name, description, price, stock, sizes_json, image_url, featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(slug, categoryId, name, description, price, stock, sizesJson, imageUrl, featured);

  const created = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name
       FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`
    )
    .get(Number(info.lastInsertRowid));
  return res.status(201).json(formatProductRow(created));
});

app.put("/api/admin/products/:id", requireAdmin, verifyCsrf, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Product not found." });
  }

  const name = String(req.body.name ?? existing.name).trim();
  const description = String(req.body.description ?? existing.description).trim();
  const categoryId = Number(req.body.category_id ?? existing.category_id);
  const price = Number(req.body.price ?? existing.price);
  const stock = Number(req.body.stock ?? existing.stock);
  const imageUrl = String(req.body.image_url ?? existing.image_url).trim();
  const featured =
    req.body.featured !== undefined ? (req.body.featured ? 1 : 0) : existing.featured;

  let sizesJson = existing.sizes_json;
  if (req.body.sizes !== undefined) {
    const arr = Array.isArray(req.body.sizes)
      ? req.body.sizes
      : String(req.body.sizes)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
    sizesJson = JSON.stringify(arr.length ? arr : ["One Size"]);
  }

  if (!name || !description || !Number.isInteger(categoryId)) {
    return res
      .status(400)
      .json({ error: "Name, description, and category are required." });
  }
  if (!Number.isInteger(price) || price < 0) {
    return res.status(400).json({ error: "Invalid price." });
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: "Invalid stock." });
  }
  if (!isValidImageUrl(imageUrl)) {
    return res.status(400).json({ error: "Invalid image URL." });
  }

  const cat = db.prepare("SELECT id FROM categories WHERE id = ?").get(categoryId);
  if (!cat) {
    return res.status(400).json({ error: "Category does not exist." });
  }

  db.prepare(
    `UPDATE products
     SET category_id = ?, name = ?, description = ?, price = ?, stock = ?, sizes_json = ?, image_url = ?, featured = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(categoryId, name, description, price, stock, sizesJson, imageUrl, featured, id);

  const updated = db
    .prepare(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name
       FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`
    )
    .get(id);
  return res.json(formatProductRow(updated));
});

app.delete("/api/admin/products/:id", requireAdmin, verifyCsrf, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Product not found." });
  }
  db.prepare("DELETE FROM products WHERE id = ?").run(id);
  return res.json({ ok: true });
});

// Admin Categories CRUD
app.get("/api/admin/categories", requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.id ASC`
    )
    .all();
  res.json(rows);
});

app.post("/api/admin/categories", requireAdmin, verifyCsrf, (req, res) => {
  const name = String(req.body.name ?? "").trim();
  const description = String(req.body.description ?? "").trim();
  const imageUrl = String(req.body.image_url ?? "").trim();
  const slug = slugify(req.body.slug || name);

  if (!name || !slug || !description || !isValidImageUrl(imageUrl)) {
    return res.status(400).json({
      error: "Name, description, and a valid image URL are required.",
    });
  }
  const existing = db
    .prepare("SELECT id FROM categories WHERE slug = ?")
    .get(slug);
  if (existing) {
    return res.status(409).json({ error: "A category with this slug already exists." });
  }

  const info = db
    .prepare(
      "INSERT INTO categories (slug, name, description, image_url) VALUES (?, ?, ?, ?)"
    )
    .run(slug, name, description, imageUrl);
  const created = db
    .prepare("SELECT *, 0 AS product_count FROM categories WHERE id = ?")
    .get(Number(info.lastInsertRowid));
  return res.status(201).json(created);
});

app.put("/api/admin/categories/:id", requireAdmin, verifyCsrf, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM categories WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Category not found." });
  }

  const name = String(req.body.name ?? existing.name).trim();
  const description = String(req.body.description ?? existing.description).trim();
  const imageUrl = String(req.body.image_url ?? existing.image_url).trim();
  if (!name || !description || !isValidImageUrl(imageUrl)) {
    return res.status(400).json({
      error: "Name, description, and a valid image URL are required.",
    });
  }

  db.prepare(
    "UPDATE categories SET name = ?, description = ?, image_url = ? WHERE id = ?"
  ).run(name, description, imageUrl, id);

  const updated = db
    .prepare(
      `SELECT c.*, COUNT(p.id) AS product_count
       FROM categories c LEFT JOIN products p ON p.category_id = c.id
       WHERE c.id = ? GROUP BY c.id`
    )
    .get(id);
  return res.json(updated);
});

app.delete("/api/admin/categories/:id", requireAdmin, verifyCsrf, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT id FROM categories WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Category not found." });
  }
  const linked = db
    .prepare("SELECT COUNT(*) AS count FROM products WHERE category_id = ?")
    .get(id).count;
  if (linked > 0) {
    return res.status(409).json({
      error: `Cannot delete category while ${linked} product(s) are assigned to it. Reassign or delete those products first.`,
    });
  }
  db.prepare("DELETE FROM categories WHERE id = ?").run(id);
  return res.json({ ok: true });
});

// Admin Customers Management (never exposes password hashes)
app.get("/api/admin/customers", requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.full_name, c.email, c.created_at,
              COUNT(o.id) AS order_count,
              COALESCE(SUM(CASE WHEN o.order_status != 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS total_ordered
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id
       GROUP BY c.id
       ORDER BY c.id DESC`
    )
    .all();
  res.json(rows);
});

app.get("/api/admin/customers/:id/orders", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const customer = db
    .prepare("SELECT id, full_name, email, created_at FROM customers WHERE id = ?")
    .get(id);
  if (!customer) {
    return res.status(404).json({ error: "Customer not found." });
  }
  const orders = db
    .prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC")
    .all(id);
  const itemsStmt = db.prepare("SELECT * FROM order_items WHERE order_id = ?");
  return res.json({
    customer,
    orders: orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) })),
  });
});

// Admin Orders Management
app.get("/api/admin/orders", requireAdmin, (_req, res) => {
  const orders = db.prepare("SELECT * FROM orders ORDER BY id DESC").all();
  const itemsStmt = db.prepare("SELECT * FROM order_items WHERE order_id = ?");
  res.json(orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) })));
});

app.patch("/api/admin/orders/:id", requireAdmin, verifyCsrf, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Order not found." });
  }

  const validStatuses = new Set([
    "pending",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
  ]);
  const validPaymentStatuses = new Set([
    "pending",
    "unverified",
    "paid",
    "failed",
  ]);

  const nextStatus = req.body.order_status
    ? String(req.body.order_status)
    : existing.order_status;
  const nextPaymentStatus = req.body.payment_status
    ? String(req.body.payment_status)
    : existing.payment_status;
  const mpesaReceipt =
    req.body.mpesa_receipt !== undefined
      ? String(req.body.mpesa_receipt).trim() || null
      : existing.mpesa_receipt;

  if (!validStatuses.has(nextStatus)) {
    return res.status(400).json({ error: "Invalid order status." });
  }
  if (!validPaymentStatuses.has(nextPaymentStatus)) {
    return res.status(400).json({ error: "Invalid payment status." });
  }
  if (nextPaymentStatus === "paid" && !mpesaReceipt) {
    return res.status(400).json({
      error: "An M-Pesa receipt/transaction code is required to mark an order as paid.",
    });
  }

  const updated = withTransaction(() => {
    if (existing.order_status !== "cancelled" && nextStatus === "cancelled") {
      const items = db
        .prepare("SELECT product_id, quantity FROM order_items WHERE order_id = ?")
        .all(id);
      const restoreStmt = db.prepare(
        "UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?"
      );
      for (const item of items) {
        if (item.product_id) {
          restoreStmt.run(item.quantity, item.product_id);
        }
      }
    }

    db.prepare(
      `UPDATE orders
       SET order_status = ?, payment_status = ?, mpesa_receipt = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextStatus, nextPaymentStatus, mpesaReceipt, id);

    const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
    const items = db
      .prepare("SELECT * FROM order_items WHERE order_id = ?")
      .all(id);
    return { ...row, items };
  });

  return res.json(updated);
});

app.get("/api/admin/messages", requireAdmin, (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM contact_messages ORDER BY id DESC")
    .all();
  res.json(rows);
});

// Connection check routes
app.get("/hello.php", (_req, res) => {
  res
    .type("html")
    .send("TEST STARTED<br>SQLite database (nelly_wear.db) is active (Node.js).");
});

app.get("/test_connection.php", (_req, res) => {
  const productsCount = db.prepare("SELECT COUNT(*) AS count FROM products").get().count;
  res.json({ status: "ok", storage: "sqlite", productsCount });
});

// Block direct HTTP access to server internals, DB files, migrations, and dotfiles
app.use((req, res, next) => {
  const blocked = new Set([
    "/server.js",
    "/db.js",
    "/package.json",
    "/package-lock.json",
    "/metadata.json",
    "/README.md",
  ]);
  const lowerPath = req.path.toLowerCase();
  if (
    blocked.has(req.path) ||
    lowerPath.endsWith(".db") ||
    lowerPath.endsWith(".db-wal") ||
    lowerPath.endsWith(".db-shm") ||
    req.path.startsWith("/.") ||
    req.path.startsWith("/views") ||
    req.path.startsWith("/database") ||
    req.path.startsWith("/node_modules")
  ) {
    return res.status(404).send("Not found");
  }
  return next();
});

app.get(["/admin", "/admin/"], (_req, res) => {
  res.redirect("/admin.html");
});

app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(__dirname));

app.listen(PORT, HOST, () => {
  console.log(`Nelly Wear server listening on http://${HOST}:${PORT}`);
});
