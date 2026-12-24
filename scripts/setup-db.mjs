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

    // Optional first-time bootstrap only. Never reset existing accounts.
    const email = env.DIKOR_ADMIN_EMAIL?.trim().toLowerCase();
    if (email && env.DIKOR_ADMIN_PASS) {
      await pool.query(
        `INSERT INTO users (id, name, email, password_hash, role)
         SELECT $1, 'DIKOR Studio Admin', $2, $3, 'admin'
         WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin' OR lower(email) = $2)
         ON CONFLICT DO NOTHING`,
        ["usr_admin_001", email, hashPassword(env.DIKOR_ADMIN_PASS)]
      );
    }

    const sizesDogs = JSON.stringify([
      { id: "dog-5", label: "5-inch · Custom Dog Miniature", price: 2500, popular: true },
      { id: "dog-6", label: "6-inch · Collector Dog Miniature", price: 3200 },
    ]);
    const sizesCats = JSON.stringify([
      { id: "cat-5", label: "5-inch · Custom Cat Miniature", price: 2500, popular: true },
      { id: "cat-6", label: "6-inch · Collector Cat Miniature", price: 3200 },
    ]);

    const products = [
      ["prod_dogs", "dogs", "Custom Dog Miniature", "Dogs", "PLA 3D print + hand-painted, free name included", "/images/hero-dog.webp", 2500, sizesDogs, 1],
      ["prod_cats", "cats", "Custom Cat Miniature", "Cats", "PLA 3D print + hand-painted, free name included", "/images/cat-figurine-card.jpg", 2500, sizesCats, 2],
      ["prod_gifting", "gifting", "Custom Gifting", "Gifting", "Personalised 3D gifts quoted on WhatsApp", "/images/decor.webp", 0, "[]", 3],
    ];

    for (const [id, slug, name, category, tagline, image, price, sizes, sort] of products) {
      await pool.query(
        `INSERT INTO products (id, slug, name, category, tagline, image, price, sizes, active, sort)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, true, $9)
         ON CONFLICT DO NOTHING`,
        [id, slug, name, category, tagline, image, price, sizes, sort]
      );
    }

    console.log("Catalogue defaults checked. Existing prices preserved.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Setup failed:", err.message || err);
  process.exit(1);
});
