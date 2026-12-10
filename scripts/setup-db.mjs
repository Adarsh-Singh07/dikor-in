import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

function loadEnv() {
  const out = {};
  for (const file of [".env", ".env.local"]) {
    const full = path.join(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const eq = trimmed.indexOf("=");
      out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return { ...out, ...process.env };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  const env = loadEnv();
  const connStr = env.DATABASE_URL || env.DIRECT_URL;
  if (!connStr) {
    console.error("ERROR: DATABASE_URL / DIRECT_URL is missing in .env.local");
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: connStr,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  });

  try {
    const schemaPath = path.join(process.cwd(), "supabase", "schema.sql");
    const sql = fs.readFileSync(schemaPath, "utf8");
    await pool.query(sql);
    console.log("Schema verified/applied on Supabase PostgreSQL.");

    const adminEmail = env.DIKOR_ADMIN_EMAIL || "admin@dikor.in";
    const adminPass = env.DIKOR_ADMIN_PASS || "DikorAdmin#2026";
    const custEmail = env.DIKOR_TEST_CUSTOMER_EMAIL || "customer@dikor.in";
    const custPass = env.DIKOR_TEST_CUSTOMER_PASS || "DikorUser#2026";

    await pool.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, $5, 'admin', NOW())
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role = 'admin'`,
      ["usr_admin_001", "DIKOR Studio Admin", adminEmail.toLowerCase(), "9878070123", hashPassword(adminPass)]
    );

    await pool.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, $5, 'customer', NOW())
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role = 'customer'`,
      ["usr_cust_001", "Aarav Test Buyer", custEmail.toLowerCase(), "9876543210", hashPassword(custPass)]
    );

    // Rotate any legacy weak demo passwords so leaked credentials cannot log in
    await pool.query(
      `UPDATE users SET password_hash = $1 WHERE email IN ('admin@demo.in', 'customer@demo.in')`,
      [hashPassword(crypto.randomBytes(24).toString("hex"))]
    );

    // Deactivate legacy product rows (Kids, slim/bulky splits, old pricing) while preserving order history
    await pool.query(
      `UPDATE products SET active = false WHERE id NOT IN ('prod_dogs', 'prod_cats', 'prod_gifting')`
    );
    const sizesDogs = JSON.stringify([
      { id: "dog-5", label: '5-inch · Custom Dog Miniature', price: 2600, popular: true },
      { id: "dog-6", label: '6-inch · Collector Dog Miniature', price: 3300 },
    ]);
    const sizesCats = JSON.stringify([
      { id: "cat-5", label: '5" · Custom Cat Miniature', price: 2600, popular: true },
      { id: "cat-6", label: '6" · Collector Cat Miniature', price: 3300 },
    ]);

    const products = [
      ["prod_dogs", "dogs", "Custom Dog Miniature", "Dogs", "Sculpted from 4-5 phone photos", "/images/hero-dog.webp", 2600, sizesDogs, 1],
      ["prod_cats", "cats", "Custom Cat Miniature", "Cats", "Hand-painted feline likeness", "/images/cat-figurine-card.jpg", 2600, sizesCats, 2],
      ["prod_gifting", "gifting", "Custom Gifting", "Gifting", "Personalised 3D gifts quoted on WhatsApp", "/images/decor.webp", 2600, "[]", 3],
    ];

    for (const [id, slug, name, category, tagline, image, price, sizes, sort] of products) {
      await pool.query(
        `INSERT INTO products (id, slug, name, category, tagline, image, price, sizes, active, sort)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, true, $9)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           category = EXCLUDED.category,
           tagline = EXCLUDED.tagline,
           price = EXCLUDED.price,
           sizes = EXCLUDED.sizes,
           active = true,
           sort = EXCLUDED.sort`,
        [id, slug, name, category, tagline, image, price, sizes, sort]
      );
    }

    const res = await pool.query("SELECT id, email, role FROM users ORDER BY role, email");
    console.log("Users present:", res.rows);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Setup failed:", err.message || err);
  process.exit(1);
});
