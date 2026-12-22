require("dotenv").config();
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
const db = new Database(path.join(DATA_DIR, "nutrim ewa.sqlite".replace(" ", "")));
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Dry Fruits',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);
`);

const seedProducts = [
  ["Almond", "Premium almonds selected for everyday snacking and gifting.", "https://images.ctfassets.net/3s5io6mnxfqz/4OSFX4SHVylkM5kCDtRaZy/0aa0b9924f8a17d09cfeb921d66d3f01/AdobeStock_180202040.jpeg"],
  ["Cashew", "Rich, creamy cashews with a naturally satisfying crunch.", "https://cdn.shopify.com/s/files/1/0660/1965/5783/files/kaju-butter-scotch-1.png?v=1777150024"],
  ["Pista", "Delicious pistachios, perfect for snacks and special moments.", "https://www.nutshouse.in/wp-content/uploads/2021/03/Grade-A-Pistachio-Nut-Pista-SDL349571624-1-470b1.jpg"],
  ["Walnut", "Wholesome walnut kernels with a distinctive earthy flavour.", "https://dukaan.b-cdn.net/700x700/webp/projecteagle/images/4fd26403-fce2-48a3-97dc-c0efa401608e.jpg"],
  ["Raisin", "Naturally sweet raisins for desserts, breakfast and snacking.", "https://krishnaindia.in/wp-content/uploads/2025/08/Raisin-Brown-500-gm-Kismis.jpg"]
];
if (db.prepare("SELECT COUNT(*) AS n FROM products").get().n === 0) {
  const insert = db.prepare("INSERT INTO products (name, description, image) VALUES (?, ?, ?)");
  const tx = db.transaction(rows => rows.forEach(row => insert.run(...row)));
  tx(seedProducts);

}


const updateProductImages = db.prepare(
  "UPDATE products SET image = ? WHERE name = ?"
);

for (const product of seedProducts) {
  updateProductImages.run(product[2], product[0]);
}

console.log("Product images synced with database!");


const username = process.env.ADMIN_USERNAME || "admin";
const password = process.env.ADMIN_PASSWORD || "Admin#@1234";
if (!db.prepare("SELECT id FROM admins WHERE username = ?").get(username)) {
  db.prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)").run(username, bcrypt.hashSync(password, 12));
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || "development-secret-change-me",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const orderLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: "draft-7", legacyHeaders: false });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: "draft-7", legacyHeaders: false });
const requireAdmin = (req, res, next) => req.session.admin ? next() : res.status(401).json({ error: "Please log in as admin." });

app.get("/api/products", (req, res) => {
  const products = db.prepare("SELECT id, name, description, image, category FROM products WHERE active = 1 ORDER BY id").all();
  res.json(products);
});

app.post("/api/orders", orderLimiter, (req, res) => {
  const { customerName, phone, address = "", items, note = "" } = req.body || {};
  if (!customerName || customerName.trim().length < 2) return res.status(400).json({ error: "Please enter your name." });
  if (!/^[0-9+\-\s]{8,16}$/.test(phone || "")) return res.status(400).json({ error: "Please enter a valid phone number." });
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) return res.status(400).json({ error: "Please add at least one product." });
  const cleanItems = items.map(i => ({ name: String(i.name || "").slice(0, 80), quantity: Math.max(1, Math.min(99, Number(i.quantity) || 1)) }));
  const result = db.prepare("INSERT INTO orders (customer_name, phone, address, items, note) VALUES (?, ?, ?, ?, ?)")
    .run(customerName.trim().slice(0, 100), phone.trim().slice(0, 20), String(address).slice(0, 500), JSON.stringify(cleanItems), String(note).slice(0, 500));
  res.status(201).json({ ok: true, orderId: result.lastInsertRowid, whatsapp: process.env.WHATSAPP_NUMBER || "917838341820" });
});

app.post("/api/admin/login", loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  const admin = db.prepare("SELECT * FROM admins WHERE username = ?").get(String(username || ""));
  if (!admin || !bcrypt.compareSync(String(password || ""), admin.password_hash)) return res.status(401).json({ error: "Incorrect username or password." });
  req.session.admin = { id: admin.id, username: admin.username };
  res.json({ ok: true, username: admin.username });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/admin/me", (req, res) => res.json({ loggedIn: !!req.session.admin, username: req.session.admin?.username || null }));
app.get("/api/admin/orders", requireAdmin, (req, res) => {
  const rows = db.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 250").all();
  res.json(rows.map(r => ({ ...r, items: JSON.parse(r.items) })));
});
app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
  const allowed = ["New", "Contacted", "Confirmed", "Packed", "Completed", "Cancelled"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ error: "Invalid status." });
  const result = db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(req.body.status, Number(req.params.id));
  res.json({ ok: result.changes > 0 });
});
app.get("/api/admin/products", requireAdmin, (req, res) => res.json(db.prepare("SELECT * FROM products ORDER BY id DESC").all()));
app.post("/api/admin/products", requireAdmin, (req, res) => {
  const { name, description = "", image = "", category = "Dry Fruits" } = req.body || {};
  if (!name || !image) return res.status(400).json({ error: "Product name and image URL are required." });
  const result = db.prepare("INSERT INTO products (name, description, image, category) VALUES (?, ?, ?, ?)")
    .run(String(name).slice(0, 80), String(description).slice(0, 300), String(image).slice(0, 1000), String(category).slice(0, 60));
  res.status(201).json({ id: result.lastInsertRowid });
});
app.patch("/api/admin/products/:id", requireAdmin, (req, res) => {
  const { name, description, image, active } = req.body || {};
  const result = db.prepare("UPDATE products SET name = COALESCE(?, name), description = COALESCE(?, description), image = COALESCE(?, image), active = COALESCE(?, active) WHERE id = ?")
    .run(name ?? null, description ?? null, image ?? null, active === undefined ? null : (active ? 1 : 0), Number(req.params.id));
  res.json({ ok: result.changes > 0 });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`Nutri Mewa running at http://localhost:${PORT}`));
