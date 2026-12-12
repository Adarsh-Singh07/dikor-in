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
    connectionTimeoutMillis: 12000,
  });

  try {
    const schemaPath = path.join(process.cwd(), "supabase", "schema.sql");
    const sql = fs.readFileSync(schemaPath, "utf8");
    await pool.query(sql);
    console.log("Schema verified/applied on Supabase PostgreSQL.");

    // Ensure Supabase Storage bucket `dikor-media` exists with 75 MB file limit (78,643,200 bytes)
    await pool.query(`
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES (
        'dikor-media',
        'dikor-media',
        true,
        78643200,
        ARRAY['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']
      )
      ON CONFLICT (id) DO UPDATE SET
        public = true,
        file_size_limit = 78643200,
        allowed_mime_types = EXCLUDED.allowed_mime_types;
    `);

    // Allow public read and server/authenticated object writes in dikor-media
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='dikor_media_read') THEN
          CREATE POLICY dikor_media_read ON storage.objects FOR SELECT USING (bucket_id = 'dikor-media');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='dikor_media_insert') THEN
          CREATE POLICY dikor_media_insert ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'dikor-media');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='dikor_media_update') THEN
          CREATE POLICY dikor_media_update ON storage.objects FOR UPDATE USING (bucket_id = 'dikor-media');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='dikor_media_delete') THEN
          CREATE POLICY dikor_media_delete ON storage.objects FOR DELETE USING (bucket_id = 'dikor-media');
        END IF;
      END
      $$;
    `);
    console.log("Supabase Storage bucket `dikor-media` (75 MB limit) & policies configured.");

    // Clean legacy template test rows so live dashboards start clean
    const delOrders = await pool.query(`
      DELETE FROM orders
      WHERE id IN ('ord_demo_radha', 'ord_demo_gappu', 'ord_mvy3uwzb954bd03c', 'ord_mvy4sxiue61c6a1e', 'ord_mvy4vman3e0d45be')
         OR title ILIKE 'TEST_%'
         OR user_id LIKE 'u_mvy%'
         OR user_id IN ('u_admin', 'u_customer')
      RETURNING id
    `);
    const delUsers = await pool.query(`
      DELETE FROM users
      WHERE id LIKE 'u_mvy%'
         OR id IN ('u_admin', 'u_customer')
         OR email LIKE 'test_%@example.com'
         OR email IN ('guest.tester@example.com', 'admin@demo.in', 'customer@demo.in')
      RETURNING id
    `);
    console.log(`Cleaned legacy test rows: ${delOrders.rowCount} orders, ${delUsers.rowCount} users.`);

    // Seed clean private admin & customer test accounts (hashed with scrypt)
    const adminEmail = (env.DIKOR_ADMIN_EMAIL || "admin@dikor.in").toLowerCase();
    const adminPass = env.DIKOR_ADMIN_PASS || "DikorAdmin#2026";
    const custEmail = (env.DIKOR_TEST_CUSTOMER_EMAIL || "customer@dikor.in").toLowerCase();
    const custPass = env.DIKOR_TEST_CUSTOMER_PASS || "DikorUser#2026";

    await pool.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, $5, 'admin', NOW())
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role = 'admin'`,
      ["usr_admin_001", "DIKOR Studio Admin", adminEmail, "", hashPassword(adminPass)]
    );

    await pool.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, $5, 'customer', NOW())
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role = 'customer'`,
      ["usr_cust_001", "Aarav Test Buyer", custEmail, "", hashPassword(custPass)]
    );

    // Remove legacy inactive product rows so live catalog shows only canonical categories
    await pool.query(
      `DELETE FROM products WHERE id NOT IN ('prod_dogs', 'prod_cats', 'prod_gifting', 'prod_base')`
    );

    const sizesDogs = JSON.stringify([
      { id: "dog-5", label: "5-inch · Custom Dog Miniature", price: 2600, popular: true },
      { id: "dog-6", label: "6-inch · Collector Dog Miniature", price: 3300 },
    ]);
    const sizesCats = JSON.stringify([
      { id: "cat-5", label: "5-inch · Custom Cat Miniature", price: 2600, popular: true },
      { id: "cat-6", label: "6-inch · Collector Cat Miniature", price: 3300 },
    ]);

    const products = [
      ["prod_dogs", "dogs", "Custom Dog Miniature", "Dogs", "PLA 3D print + hand-painted, free name included", "/images/hero-dog.webp", 2600, sizesDogs, 1],
      ["prod_cats", "cats", "Custom Cat Miniature", "Cats", "PLA 3D print + hand-painted, free name included", "/images/cat-figurine-card.jpg", 2600, sizesCats, 2],
      ["prod_gifting", "gifting", "Custom Gifting", "Gifting", "Personalised 3D gifts quoted on WhatsApp", "/images/decor.webp", 0, "[]", 3],
      ["prod_base", "display-base", "Display Base Pedestal (Add-on)", "Gifting", "Optional standalone pedestal for pet miniatures, quoted on WhatsApp", "/images/hero-dog.webp", 0, "[]", 4],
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

    const usersRes = await pool.query("SELECT id, email, role FROM users ORDER BY role, email");
    const ordRes = await pool.query("SELECT COUNT(*) AS count FROM orders");
    const prodRes = await pool.query("SELECT id, category, price FROM products WHERE active = true ORDER BY sort ASC");
    console.log("Users present:", usersRes.rows);
    console.log("Orders count:", ordRes.rows[0].count);
    console.log("Active products:", prodRes.rows);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Setup failed:", err.message || err);
  process.exit(1);
});
