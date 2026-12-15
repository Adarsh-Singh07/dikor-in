import { query } from "./pg";
import { hashPassword } from "./crypto-auth";
import type { OrderItem } from "./types";

export type Role = "customer" | "admin";
export type Category = "Dogs" | "Cats" | "Gifting" | "Humans" | "Pets" | "Kids" | "Decor";

export type OrderStatus =
  | "photos_received"
  | "advance_pending"
  | "advance_paid"
  | "in_production"
  | "approval_shared"
  | "changes_requested"
  | "approved"
  | "balance_pending"
  | "balance_paid"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface DBUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city?: string;
  pincode?: string;
  address?: string;
  password?: string;
  role: Role;
  createdAt: string;
}

export interface DBUserStat {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

export interface DBOtp {
  email: string;
  codeHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

export interface DBProductSize {
  id: string;
  label: string;
  price: number | null;
  popular?: boolean;
}

export interface DBProduct {
  id: string;
  title: string;
  category: string;
  tagline: string;
  description: string;
  imageUrl: string;
  basePrice: number;
  advancePct: number;
  isActive: boolean;
  sizes: DBProductSize[];
  craftingDays: number;
  shippingDays: number;
}

export interface DBOrderEvent {
  at: string;
  status: OrderStatus;
  note?: string;
  by?: string;
}

export interface DBOrder {
  id: string;
  trackingToken: string;
  userId: string | null;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  source: "web" | "whatsapp" | "instagram" | "manual_admin";
  title: string;
  category: Category;
  subjectName?: string;
  tagText?: string;
  description: string;
  photos: string[];
  photoKeys?: string[];
  size: string;
  material: string;
  city: string;
  status: OrderStatus;
  totalPrice: number;
  advancePct: number;
  advanceAmount: number;
  balanceAmount: number;
  advancePaid: boolean;
  balancePaid: boolean;
  timelineDays: number;
  approvalVideoUrl: string | null;
  proofVideoPath?: string | null;
  proofVideoProvider?: string | null;
  deliveredAt?: string | null;
  proofVideoDeletedAt?: string | null;
  photosPurgedAt?: string | null;
  approvalPhotos: string[];
  studioNotes: string;
  revisionCount: number;
  trackingNumber: string | null;
  courierPartner: string | null;
  items?: OrderItem[];
  events: DBOrderEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface DBOrderPaymentMeta {
  id: string;
  userId: string | null;
  customerEmail: string | null;
  trackingToken: string;
  status: OrderStatus;
  totalPrice: number;
  advancePct: number;
  advanceAmount: number;
  balanceAmount: number;
  advancePaid: boolean;
  balancePaid: boolean;
  title: string;
  customerName: string;
}

export interface DBPayment {
  id: string;
  orderId: string;
  paymentType: "advance" | "balance" | "full";
  amount: number;
  gateway: string;
  status: "pending" | "success" | "failed" | "refunded";
  transactionId?: string;
  createdAt: string;
}

export interface DBInvoice {
  id: string;
  orderId: string;
  invoiceNumber: string;
  amount: number;
  advancePaid: number;
  balancePaid: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  htmlContent: string;
  sentToEmail: string | null;
  sentAt: string | null;
  createdAt: string;
}

const DEFAULT_MATERIAL = "PLA 3D Print + Hand-Painted Finish";
const DEFAULT_TIMELINE_DAYS = 14;

// In-memory fallback cache when offline or local testing (shared across Next.js route chunks via globalThis)
interface LocalCacheStore {
  users: Map<string, DBUser>;
  orders: Map<string, DBOrder>;
  products: Map<string, DBProduct>;
  payments: Map<string, DBPayment>;
  invoices: Map<string, DBInvoice>;
  otps: Map<string, DBOtp>;
  seeded: boolean;
}

const globalForCache = globalThis as typeof globalThis & {
  __dikorLocalCache?: LocalCacheStore;
};

const localCache: LocalCacheStore =
  globalForCache.__dikorLocalCache ??
  (globalForCache.__dikorLocalCache = {
    users: new Map<string, DBUser>(),
    orders: new Map<string, DBOrder>(),
    products: new Map<string, DBProduct>(),
    payments: new Map<string, DBPayment>(),
    invoices: new Map<string, DBInvoice>(),
    otps: new Map<string, DBOtp>(),
    seeded: false,
  });

// Ensure otps map exists even if __dikorLocalCache was initialized before upgrade
if (!localCache.otps) {
  localCache.otps = new Map<string, DBOtp>();
}

function seedFallbackData() {
  if (localCache.seeded) return;
  localCache.seeded = true;

  const adminEmail = (process.env.DIKOR_ADMIN_EMAIL || "admin@dikor.in").toLowerCase();
  const adminPass = process.env.DIKOR_ADMIN_PASS || "DikorAdmin#2026";
  const custEmail = (process.env.DIKOR_TEST_CUSTOMER_EMAIL || "customer@dikor.in").toLowerCase();
  const custPass = process.env.DIKOR_TEST_CUSTOMER_PASS || "DikorUser#2026";

  const admin: DBUser = {
    id: "usr_admin_001",
    name: "DIKOR Studio Admin",
    email: adminEmail,
    phone: "9878070123",
    password: hashPassword(adminPass),
    role: "admin",
    createdAt: new Date().toISOString(),
  };
  const testCustomer: DBUser = {
    id: "usr_cust_001",
    name: "Aarav Test Buyer",
    email: custEmail,
    phone: "9876543210",
    password: hashPassword(custPass),
    role: "customer",
    createdAt: new Date().toISOString(),
  };
  localCache.users.set(admin.id, admin);
  localCache.users.set(testCustomer.id, testCustomer);
}

seedFallbackData();

function computePaymentSplit(total: number, pct: number) {
  const tot = Number(total) || 0;
  const advPct = Number(pct) || 75;
  const advanceAmount = tot > 0 ? Math.round((tot * advPct) / 100) : 0;
  const balanceAmount = tot > 0 ? tot - advanceAmount : 0;
  return { totalPrice: tot, advancePct: advPct, advanceAmount, balanceAmount };
}

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((item) => String(item));
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export const dikorDB = {
  // ---- PRODUCTS ----
  async getProducts(includeInactive = false): Promise<DBProduct[]> {
    const whereClause = includeInactive
      ? `WHERE LOWER(COALESCE(category, '')) <> 'kids'`
      : `WHERE active = true AND LOWER(COALESCE(category, '')) <> 'kids'`;

    const res = await query(
      `SELECT id, slug, name, category, tagline, description, image, price, advance_pct, sizes, photo_hint, active
       FROM products
       ${whereClause}
       ORDER BY sort ASC, created_at ASC`
    );
    if (res && res.rows.length > 0) {
      return res.rows.map(mapRowToProduct);
    }
    const cached = Array.from(localCache.products.values());
    return includeInactive ? cached : cached.filter((p) => p.isActive);
  },

  async createProduct(input: {
    id?: string;
    slug?: string;
    title: string;
    category: string;
    tagline?: string;
    description?: string;
    imageUrl?: string;
    basePrice?: number;
    advancePct?: number;
    sizes?: DBProductSize[];
    photoHint?: string;
    isActive?: boolean;
    sort?: number;
  }): Promise<DBProduct> {
    const id =
      input.id?.trim() ||
      `prod_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const baseSlug = input.title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const slug = input.slug?.trim() || `${baseSlug || "item"}-${Date.now().toString(36)}`;
    const basePrice = Number.isFinite(Number(input.basePrice)) ? Math.max(0, Math.round(Number(input.basePrice))) : 0;
    const rawAdv = Number(input.advancePct);
    const advancePct = Number.isFinite(rawAdv) ? Math.min(100, Math.max(10, Math.round(rawAdv))) : 75;
    const sizes = Array.isArray(input.sizes) ? input.sizes : [];
    const imageUrl = input.imageUrl?.trim() || "/images/decor.webp";
    const isActive = input.isActive !== false;
    const sort = Number.isFinite(Number(input.sort)) ? Math.round(Number(input.sort)) : 50;

    const res = await query(
      `INSERT INTO products (id, slug, name, category, tagline, description, image, price, advance_pct, sizes, photo_hint, active, sort, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13, NOW())
       RETURNING id, slug, name, category, tagline, description, image, price, advance_pct, sizes, photo_hint, active`,
      [
        id,
        slug,
        input.title.trim(),
        input.category.trim() || "Gifting",
        input.tagline?.trim() || "",
        input.description?.trim() || "",
        imageUrl,
        basePrice,
        advancePct,
        JSON.stringify(sizes),
        input.photoHint?.trim() || "",
        isActive,
        sort,
      ]
    );

    if (res && res.rows.length > 0) {
      const mapped = mapRowToProduct(res.rows[0]);
      localCache.products.set(mapped.id, mapped);
      return mapped;
    }

    const product: DBProduct = {
      id,
      title: input.title.trim(),
      category: input.category.trim() || "Gifting",
      tagline: input.tagline?.trim() || "",
      description: input.description?.trim() || "",
      imageUrl,
      basePrice,
      advancePct,
      isActive,
      sizes,
      craftingDays: 8,
      shippingDays: 6,
    };
    localCache.products.set(product.id, product);
    return product;
  },

  async updateProduct(id: string, patch: Partial<DBProduct>): Promise<boolean> {
    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    if (patch.title !== undefined) {
      sets.push(`name = $${idx++}`);
      vals.push(patch.title);
    }
    if (patch.category !== undefined) {
      sets.push(`category = $${idx++}`);
      vals.push(patch.category);
    }
    if (patch.tagline !== undefined) {
      sets.push(`tagline = $${idx++}`);
      vals.push(patch.tagline);
    }
    if (patch.description !== undefined) {
      sets.push(`description = $${idx++}`);
      vals.push(patch.description);
    }
    if (patch.imageUrl !== undefined) {
      sets.push(`image = $${idx++}`);
      vals.push(patch.imageUrl);
    }
    if (patch.basePrice !== undefined) {
      sets.push(`price = $${idx++}`);
      vals.push(patch.basePrice);
    }
    if (patch.advancePct !== undefined) {
      sets.push(`advance_pct = $${idx++}`);
      vals.push(Math.min(100, Math.max(10, Math.round(Number(patch.advancePct) || 75))));
    }
    if (patch.sizes !== undefined) {
      sets.push(`sizes = $${idx++}::jsonb`);
      vals.push(JSON.stringify(patch.sizes));
    }
    if (patch.isActive !== undefined) {
      sets.push(`active = $${idx++}`);
      vals.push(patch.isActive);
    }

    const p = localCache.products.get(id);
    if (p) Object.assign(p, patch);

    if (sets.length > 0) {
      vals.push(id);
      const res = await query(`UPDATE products SET ${sets.join(", ")} WHERE id = $${idx}`, vals);
      if (res && res.rowCount !== null && res.rowCount > 0) return true;
    }

    return Boolean(p || sets.length === 0);
  },

  async deleteProduct(id: string, permanent = false): Promise<boolean> {
    if (permanent) {
      const res = await query(`DELETE FROM products WHERE id = $1`, [id]);
      const existed = localCache.products.delete(id);
      if (res && res.rowCount !== null) return res.rowCount > 0 || existed;
      return existed;
    }
    const res = await query(`UPDATE products SET active = false WHERE id = $1`, [id]);
    const cached = localCache.products.get(id);
    if (cached) cached.isActive = false;
    if (res && res.rowCount !== null) {
      return res.rowCount > 0 || Boolean(cached);
    }
    return Boolean(cached);
  },

  // ---- USERS ----
  async findUserByEmail(email: string): Promise<DBUser | null> {
    const clean = email.trim().toLowerCase();
    const res = await query(
      `SELECT id, name, email, phone, city, pincode, address, role, password_hash, created_at
       FROM users
       WHERE email ILIKE $1
       LIMIT 1`,
      [clean]
    );
    if (res && res.rows.length > 0) {
      return mapRowToUser(res.rows[0]);
    }

    for (const u of localCache.users.values()) {
      if (u.email && u.email.toLowerCase() === clean) return u;
    }
    return null;
  },

  async findUserByPhone(phone: string): Promise<DBUser | null> {
    const clean = phone.replace(/\D/g, "");
    if (!clean) return null;
    const last10 = clean.length >= 10 ? clean.slice(-10) : clean;
    const res = await query(
      `SELECT id, name, email, phone, city, pincode, address, role, password_hash, created_at
       FROM users
       WHERE phone = $1
          OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g'), 10) = $2
       LIMIT 1`,
      [clean, last10]
    );
    if (res && res.rows.length > 0) {
      return mapRowToUser(res.rows[0]);
    }

    for (const u of localCache.users.values()) {
      const uClean = u.phone ? u.phone.replace(/\D/g, "") : "";
      if (uClean && (uClean === clean || (last10.length === 10 && uClean.slice(-10) === last10))) {
        return u;
      }
    }
    return null;
  },

  async getUser(id: string): Promise<DBUser | null> {
    const res = await query(
      `SELECT id, name, email, phone, city, pincode, address, role, password_hash, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    if (res && res.rows.length > 0) {
      return mapRowToUser(res.rows[0]);
    }
    for (const u of localCache.users.values()) {
      if (u.id === id) return u;
    }
    return null;
  },

  async updateUser(
    id: string,
    patch: {
      name?: string;
      phone?: string | null;
      city?: string;
      pincode?: string;
      address?: string;
      email?: string;
      password?: string;
    }
  ): Promise<DBUser | null> {
    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    if (patch.name !== undefined) {
      sets.push(`name = $${idx++}`);
      vals.push(patch.name.trim());
    }
    if (patch.phone !== undefined) {
      sets.push(`phone = $${idx++}`);
      vals.push(patch.phone ? patch.phone.trim() : "");
    }
    if (patch.city !== undefined) {
      sets.push(`city = $${idx++}`);
      vals.push(patch.city.trim());
    }
    if (patch.pincode !== undefined) {
      sets.push(`pincode = $${idx++}`);
      vals.push(patch.pincode.trim());
    }
    if (patch.address !== undefined) {
      sets.push(`address = $${idx++}`);
      vals.push(patch.address.trim());
    }
    if (patch.email !== undefined) {
      sets.push(`email = $${idx++}`);
      vals.push(patch.email.trim().toLowerCase());
    }
    if (patch.password !== undefined) {
      sets.push(`password_hash = $${idx++}`);
      vals.push(patch.password);
    }

    const cached = localCache.users.get(id);
    if (cached) Object.assign(cached, patch);

    if (sets.length > 0) {
      vals.push(id);
      const res = await query(
        `UPDATE users SET ${sets.join(", ")} WHERE id = $${idx}
         RETURNING id, name, email, phone, city, pincode, address, role, password_hash, created_at`,
        vals
      );
      if (res && res.rows.length > 0) {
        return mapRowToUser(res.rows[0]);
      }
    }

    return this.getUser(id);
  },

  async createUser(
    arg: string | { name: string; email?: string; phone?: string; password?: string; role?: Role },
    emailArg?: string,
    passwordArg?: string,
    phoneArg?: string
  ): Promise<DBUser> {
    const user =
      typeof arg === "string"
        ? { name: arg, email: emailArg, password: passwordArg, phone: phoneArg, role: "customer" as Role }
        : arg;

    const id = `usr_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const email = user.email ? user.email.trim().toLowerCase() : null;
    const phone = (user.phone || "").trim();
    const password = user.password || "";
    const role = user.role || "customer";

    const res = await query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (email) DO UPDATE SET
         name = COALESCE(NULLIF(users.name, ''), EXCLUDED.name)
       RETURNING id, name, email, phone, city, pincode, address, role, password_hash, created_at`,
      [id, user.name, email, phone, password, role]
    );

    if (res && res.rows.length > 0) {
      return mapRowToUser(res.rows[0]);
    }

    const newUser: DBUser = {
      id,
      name: user.name,
      email,
      phone,
      password,
      role,
      createdAt: new Date().toISOString(),
    };
    localCache.users.set(newUser.id, newUser);
    return newUser;
  },

  async getUserStatsForAdmin(): Promise<DBUserStat[]> {
    const res = await query(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.phone,
         u.role,
         u.created_at,
         COUNT(o.id)::int AS order_count,
         COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN o.price ELSE 0 END), 0)::int AS total_spent,
         MAX(o.created_at) AS last_order_at
       FROM users u
       LEFT JOIN orders o
         ON o.user_id = u.id
         OR (u.email IS NOT NULL AND o.customer_email IS NOT NULL AND LOWER(o.customer_email) = LOWER(u.email))
       GROUP BY u.id, u.name, u.email, u.phone, u.role, u.created_at
       ORDER BY u.created_at DESC`
    );

    if (res && res.rows.length > 0) {
      return res.rows.map((r) => ({
        id: r.id,
        name: r.name || "Customer",
        email: r.email || null,
        phone: r.phone || null,
        role: (r.role as Role) || "customer",
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
        orderCount: Number(r.order_count) || 0,
        totalSpent: Number(r.total_spent) || 0,
        lastOrderAt: r.last_order_at ? new Date(r.last_order_at).toISOString() : null,
      }));
    }

    const allOrders = Array.from(localCache.orders.values());
    return Array.from(localCache.users.values())
      .map((u) => {
        const userOrders = allOrders.filter(
          (o) =>
            o.userId === u.id ||
            (u.email && o.customerEmail && o.customerEmail.toLowerCase() === u.email.toLowerCase())
        );
        const totalSpent = userOrders
          .filter((o) => o.status !== "cancelled")
          .reduce((sum, o) => sum + (o.totalPrice || 0), 0);
        const sortedDates = userOrders.map((o) => o.createdAt).sort((a, b) => b.localeCompare(a));
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          role: u.role,
          createdAt: u.createdAt,
          orderCount: userOrders.length,
          totalSpent,
          lastOrderAt: sortedDates[0] || null,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  // ---- OTPS ----
  async getOtp(email: string): Promise<DBOtp | null> {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;

    const res = await query(
      `SELECT email, code_hash, expires_at, last_sent_at, attempts
       FROM otps
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [clean]
    );
    if (res && res.rows.length > 0) {
      const r = res.rows[0];
      return {
        email: String(r.email).toLowerCase(),
        codeHash: String(r.code_hash),
        expiresAt: Number(r.expires_at) || 0,
        lastSentAt: Number(r.last_sent_at) || 0,
        attempts: Number(r.attempts) || 0,
      };
    }

    return localCache.otps.get(clean) ?? null;
  },

  async upsertOtp(
    email: string,
    codeHash: string,
    expiresAt: number,
    lastSentAt: number
  ): Promise<DBOtp> {
    const clean = email.trim().toLowerCase();
    const res = await query(
      `INSERT INTO otps (email, code_hash, expires_at, last_sent_at, attempts)
       VALUES ($1, $2, $3, $4, 0)
       ON CONFLICT (email) DO UPDATE SET
         code_hash = EXCLUDED.code_hash,
         expires_at = EXCLUDED.expires_at,
         last_sent_at = EXCLUDED.last_sent_at,
         attempts = 0
       RETURNING email, code_hash, expires_at, last_sent_at, attempts`,
      [clean, codeHash, expiresAt, lastSentAt]
    );

    if (res && res.rows.length > 0) {
      const r = res.rows[0];
      return {
        email: String(r.email).toLowerCase(),
        codeHash: String(r.code_hash),
        expiresAt: Number(r.expires_at) || expiresAt,
        lastSentAt: Number(r.last_sent_at) || lastSentAt,
        attempts: Number(r.attempts) || 0,
      };
    }

    const otp: DBOtp = {
      email: clean,
      codeHash,
      expiresAt,
      lastSentAt,
      attempts: 0,
    };
    localCache.otps.set(clean, otp);
    return otp;
  },

  async incrementOtpAttempts(email: string): Promise<number> {
    const clean = email.trim().toLowerCase();
    if (!clean) return 0;

    const res = await query(
      `UPDATE otps SET attempts = attempts + 1 WHERE LOWER(email) = $1 RETURNING attempts`,
      [clean]
    );
    if (res && res.rows.length > 0) {
      return Number(res.rows[0].attempts) || 0;
    }

    const cached = localCache.otps.get(clean);
    if (cached) {
      cached.attempts += 1;
      return cached.attempts;
    }
    return 0;
  },

  async deleteOtp(email: string): Promise<void> {
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    await query(`DELETE FROM otps WHERE LOWER(email) = $1`, [clean]);
    localCache.otps.delete(clean);
  },

  // ---- ORDERS ----
  async getOrders(): Promise<DBOrder[]> {
    const res = await query(`SELECT * FROM orders ORDER BY created_at DESC`);
    if (res && res.rows.length > 0) {
      return res.rows.map(mapRowToOrder);
    }
    return Array.from(localCache.orders.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getOrdersByUser(userId: string, email?: string | null, phone?: string | null): Promise<DBOrder[]> {
    const cleanEmail = email ? email.trim().toLowerCase() : null;
    const cleanPhone = phone ? phone.replace(/\D/g, "") : null;

    const res = await query(
      `SELECT * FROM orders
       WHERE user_id = $1
          OR ($2::text IS NOT NULL AND (customer_email ILIKE $2 OR user_id IN (SELECT id FROM users WHERE email ILIKE $2)))
          OR ($3::text IS NOT NULL AND (phone = $3 OR user_id IN (SELECT id FROM users WHERE phone = $3)))
       ORDER BY created_at DESC`,
      [userId, cleanEmail, cleanPhone]
    );

    if (res && res.rows.length > 0) {
      return res.rows.map(mapRowToOrder);
    }

    return Array.from(localCache.orders.values())
      .filter((o) => o.userId === userId || (cleanEmail && o.customerEmail?.toLowerCase() === cleanEmail))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getOrder(idOrToken: string): Promise<DBOrder | null> {
    const res = await query(
      `SELECT * FROM orders WHERE id = $1 OR tracking_token = $1 LIMIT 1`,
      [idOrToken]
    );
    if (res && res.rows.length > 0) {
      return mapRowToOrder(res.rows[0]);
    }

    for (const o of localCache.orders.values()) {
      if (o.id === idOrToken || o.trackingToken === idOrToken) return o;
    }
    return null;
  },

  async getOrderPaymentMeta(id: string): Promise<DBOrderPaymentMeta | null> {
    const res = await query(
      `SELECT id, user_id, customer_email, tracking_token, status, price, advance_pct, advance_paid, balance_paid, title, customer_name
       FROM orders
       WHERE id = $1 OR tracking_token = $1
       LIMIT 1`,
      [id]
    );
    if (res && res.rows.length > 0) {
      const r = res.rows[0];
      const split = computePaymentSplit(Number(r.price) || 0, Number(r.advance_pct) || 75);
      return {
        id: r.id,
        userId: r.user_id ?? null,
        customerEmail: r.customer_email ?? null,
        trackingToken: r.tracking_token || r.id,
        status: (r.status as OrderStatus) || "photos_received",
        totalPrice: split.totalPrice,
        advancePct: split.advancePct,
        advanceAmount: split.advanceAmount,
        balanceAmount: split.balanceAmount,
        advancePaid: Boolean(r.advance_paid),
        balancePaid: Boolean(r.balance_paid),
        title: r.title || "Custom 3D Figurine",
        customerName: r.customer_name || "Customer",
      };
    }

    for (const o of localCache.orders.values()) {
      if (o.id === id || o.trackingToken === id) {
        const split = computePaymentSplit(o.totalPrice, o.advancePct);
        return {
          id: o.id,
          userId: o.userId,
          customerEmail: o.customerEmail,
          trackingToken: o.trackingToken,
          status: o.status,
          totalPrice: split.totalPrice,
          advancePct: split.advancePct,
          advanceAmount: split.advanceAmount,
          balanceAmount: split.balanceAmount,
          advancePaid: o.advancePaid,
          balancePaid: o.balancePaid,
          title: o.title,
          customerName: o.customerName,
        };
      }
    }
    return null;
  },

  async createOrder(data: {
    userId?: string | null;
    customerName: string;
    customerEmail?: string | null;
    customerPhone?: string | null;
    source?: "web" | "whatsapp" | "instagram" | "manual_admin";
    title: string;
    category: Category;
    subjectName?: string;
    tagText?: string;
    description?: string;
    photos?: string[];
    photoKeys?: string[];
    size: string;
    material?: string;
    timelineDays?: number;
    price?: number | null;
    totalPrice?: number;
    advancePct?: number;
    city?: string;
    items?: OrderItem[];
  }): Promise<DBOrder> {
    const timestamp = Date.now().toString().slice(-4);
    const orderId = `DKR-${new Date().getFullYear()}-${timestamp}${Math.floor(Math.random() * 90 + 10)}`;
    const trackingToken = `tk_${Math.random().toString(36).substring(2, 10)}`;
    const finalPrice =
      typeof data.totalPrice === "number"
        ? data.totalPrice
        : typeof data.price === "number"
          ? data.price
          : 0;
    const advancePct = data.advancePct || 75;
    const { advanceAmount, balanceAmount } = computePaymentSplit(finalPrice, advancePct);
    const material = data.material || DEFAULT_MATERIAL;
    const timelineDays =
      typeof data.timelineDays === "number" && data.timelineDays > 0
        ? Math.round(data.timelineDays)
        : DEFAULT_TIMELINE_DAYS;
    const photoKeys = Array.isArray(data.photoKeys) ? data.photoKeys : [];
    const cleanItems = Array.isArray(data.items) ? data.items : [];
    const now = new Date().toISOString();

    const initialEvent: DBOrderEvent = {
      at: now,
      status: "photos_received",
      note: `Order ${orderId} initiated (${data.source || "web"}).`,
      by: data.customerName,
    };

    const res = await query(
      `INSERT INTO orders (
        id, user_id, title, category, description, photos, photo_keys, size, material, city,
        pincode, address, phone, source, status, price, advance_pct, timeline_days,
        demo_video, demo_note, revision_count, production_stage, advance_paid, balance_paid,
        courier, tracking_id, invoice_no, events, tracking_token, customer_name, customer_email,
        subject_name, tag_text, items, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18,
        $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34::jsonb, NOW(), NOW()
      ) RETURNING *`,
      [
        orderId,
        data.userId || "u_guest",
        data.title,
        data.category,
        data.description || "",
        JSON.stringify(data.photos || []),
        JSON.stringify(photoKeys),
        data.size,
        material,
        data.city || "Pan India",
        "",
        "",
        data.customerPhone || "",
        data.source || "web",
        "photos_received",
        finalPrice,
        advancePct,
        timelineDays,
        null,
        "",
        0,
        "Pending Advance",
        false,
        false,
        "BlueDart Express",
        "",
        null,
        JSON.stringify([initialEvent]),
        trackingToken,
        data.customerName,
        data.customerEmail || null,
        data.subjectName || "",
        data.tagText || "",
        JSON.stringify(cleanItems),
      ]
    );

    if (res && res.rows.length > 0) {
      return mapRowToOrder(res.rows[0]);
    }

    const order: DBOrder = {
      id: orderId,
      trackingToken,
      userId: data.userId || null,
      customerName: data.customerName,
      customerEmail: data.customerEmail || null,
      customerPhone: data.customerPhone || null,
      source: data.source || "web",
      title: data.title,
      category: data.category,
      subjectName: data.subjectName || "",
      tagText: data.tagText || "",
      description: data.description || "",
      photos: data.photos || [],
      photoKeys,
      size: data.size,
      material,
      city: data.city || "Pan India",
      status: "photos_received",
      totalPrice: finalPrice,
      advancePct,
      advanceAmount,
      balanceAmount,
      advancePaid: false,
      balancePaid: false,
      timelineDays,
      approvalVideoUrl: null,
      proofVideoPath: null,
      proofVideoProvider: null,
      deliveredAt: null,
      proofVideoDeletedAt: null,
      photosPurgedAt: null,
      approvalPhotos: [],
      studioNotes: "",
      revisionCount: 0,
      trackingNumber: null,
      courierPartner: "BlueDart Express",
      items: cleanItems,
      events: [initialEvent],
      createdAt: now,
      updatedAt: now,
    };

    localCache.orders.set(order.id, order);
    return order;
  },

  async updateOrder(
    id: string,
    patch: Partial<DBOrder>,
    eventNote?: string,
    by?: string
  ): Promise<DBOrder | null> {
    const existing = await this.getOrder(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    let events = Array.isArray(patch.events) ? patch.events : existing.events || [];
    let eventsChanged = Array.isArray(patch.events);

    const statusChanged = Boolean(patch.status && patch.status !== existing.status);
    const hasExplicitNote = Boolean(eventNote && eventNote.trim().length > 0);
    if (!eventsChanged && (statusChanged || hasExplicitNote)) {
      const ev: DBOrderEvent = {
        at: now,
        status: patch.status || existing.status,
        note: eventNote?.trim() || `Status updated to ${patch.status}`,
        by: by || "admin",
      };
      events = [...events, ev];
      eventsChanged = true;
    }

    const sets: string[] = ["updated_at = NOW()"];
    const vals: any[] = [];
    let idx = 1;

    if (patch.status !== undefined) {
      sets.push(`status = $${idx++}`);
      vals.push(patch.status);
    }
    if (eventsChanged) {
      sets.push(`events = $${idx++}`);
      vals.push(JSON.stringify(events));
    }
    if (patch.photos !== undefined) {
      sets.push(`photos = $${idx++}::jsonb`);
      vals.push(JSON.stringify(patch.photos));
    }
    if (patch.photoKeys !== undefined) {
      sets.push(`photo_keys = $${idx++}::jsonb`);
      vals.push(JSON.stringify(patch.photoKeys));
    }
    if (patch.totalPrice !== undefined) {
      sets.push(`price = $${idx++}`);
      vals.push(patch.totalPrice);
    }
    if (patch.advancePct !== undefined) {
      sets.push(`advance_pct = $${idx++}`);
      vals.push(patch.advancePct);
    }
    if (patch.advancePaid !== undefined) {
      sets.push(`advance_paid = $${idx++}`);
      vals.push(patch.advancePaid);
    }
    if (patch.balancePaid !== undefined) {
      sets.push(`balance_paid = $${idx++}`);
      vals.push(patch.balancePaid);
    }
    if (patch.trackingNumber !== undefined) {
      sets.push(`tracking_id = $${idx++}`);
      vals.push(patch.trackingNumber);
    }
    if (patch.courierPartner !== undefined) {
      sets.push(`courier = $${idx++}`);
      vals.push(patch.courierPartner);
    }
    if (patch.approvalVideoUrl !== undefined) {
      sets.push(`demo_video = $${idx++}`);
      vals.push(patch.approvalVideoUrl);
    }
    if (patch.proofVideoPath !== undefined) {
      sets.push(`proof_video_path = $${idx++}`);
      vals.push(patch.proofVideoPath);
    }
    if (patch.proofVideoProvider !== undefined) {
      sets.push(`proof_video_provider = $${idx++}`);
      vals.push(patch.proofVideoProvider);
    }
    if (patch.deliveredAt !== undefined) {
      sets.push(`delivered_at = $${idx++}`);
      vals.push(patch.deliveredAt);
    } else if (
      patch.status === "delivered" &&
      (existing.status !== "delivered" || !existing.deliveredAt)
    ) {
      sets.push(`delivered_at = NOW()`);
    }
    if (patch.proofVideoDeletedAt !== undefined) {
      sets.push(`proof_video_deleted_at = $${idx++}`);
      vals.push(patch.proofVideoDeletedAt);
    }
    if (patch.photosPurgedAt !== undefined) {
      sets.push(`photos_purged_at = $${idx++}`);
      vals.push(patch.photosPurgedAt);
    }
    if (patch.studioNotes !== undefined) {
      sets.push(`demo_note = $${idx++}`);
      vals.push(patch.studioNotes);
    }
    if (patch.timelineDays !== undefined) {
      sets.push(`timeline_days = $${idx++}`);
      vals.push(patch.timelineDays);
    }
    if (patch.revisionCount !== undefined) {
      sets.push(`revision_count = $${idx++}`);
      vals.push(patch.revisionCount);
    }
    if (patch.userId !== undefined) {
      sets.push(`user_id = $${idx++}`);
      vals.push(patch.userId);
    }

    vals.push(id);
    const res = await query(
      `UPDATE orders SET ${sets.join(", ")} WHERE id = $${idx} RETURNING *`,
      vals
    );

    if (res && res.rows.length > 0) {
      return mapRowToOrder(res.rows[0]);
    }

    const updatedTotal = patch.totalPrice !== undefined ? patch.totalPrice : existing.totalPrice;
    const updatedAdvPct = patch.advancePct !== undefined ? patch.advancePct : existing.advancePct;
    const { advanceAmount, balanceAmount } = computePaymentSplit(updatedTotal, updatedAdvPct);
    const autoDeliveredAt =
      patch.deliveredAt !== undefined
        ? patch.deliveredAt
        : patch.status === "delivered" && (existing.status !== "delivered" || !existing.deliveredAt)
          ? now
          : existing.deliveredAt ?? null;

    const updated: DBOrder = {
      ...existing,
      ...patch,
      totalPrice: updatedTotal,
      advancePct: updatedAdvPct,
      advanceAmount,
      balanceAmount,
      deliveredAt: autoDeliveredAt,
      events,
      updatedAt: now,
    };
    localCache.orders.set(id, updated);
    return updated;
  },

  async deleteOrder(id: string): Promise<boolean> {
    const res = await query(`DELETE FROM orders WHERE id = $1 RETURNING id`, [id]);
    const existedInCache = localCache.orders.delete(id);
    if (res && res.rowCount !== null) {
      return res.rowCount > 0 || existedInCache;
    }
    return existedInCache;
  },

  async getOrdersWithExpiredProofVideos(daysAfterDelivery = 7): Promise<DBOrder[]> {
    const days = Math.max(1, Math.floor(Number(daysAfterDelivery) || 7));
    const res = await query(
      `SELECT * FROM orders
       WHERE status = 'delivered'
         AND delivered_at IS NOT NULL
         AND delivered_at <= NOW() - make_interval(days => $1)
         AND proof_video_deleted_at IS NULL
         AND (
           (demo_video IS NOT NULL AND demo_video <> '')
           OR (proof_video_path IS NOT NULL AND proof_video_path <> '')
         )
       ORDER BY delivered_at ASC`,
      [days]
    );
    if (res) {
      return res.rows.map(mapRowToOrder);
    }

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return Array.from(localCache.orders.values()).filter((o) => {
      if (o.status !== "delivered" || !o.deliveredAt || o.proofVideoDeletedAt) return false;
      const hasVideo = Boolean(o.approvalVideoUrl || o.proofVideoPath);
      if (!hasVideo) return false;
      return new Date(o.deliveredAt).getTime() <= cutoff;
    });
  },

  async getOrdersWithPurgeablePhotos(daysOld = 30): Promise<DBOrder[]> {
    const days = Math.max(1, Math.floor(Number(daysOld) || 30));
    const res = await query(
      `SELECT * FROM orders
       WHERE photos_purged_at IS NULL
         AND created_at <= NOW() - make_interval(days => $1)
         AND (
           jsonb_array_length(COALESCE(photos, '[]'::jsonb)) > 1
           OR jsonb_array_length(COALESCE(photo_keys, '[]'::jsonb)) > 1
         )
       ORDER BY created_at ASC`,
      [days]
    );
    if (res) {
      return res.rows.map(mapRowToOrder);
    }

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return Array.from(localCache.orders.values()).filter((o) => {
      if (o.photosPurgedAt) return false;
      const count = Math.max(o.photos?.length || 0, o.photoKeys?.length || 0);
      if (count <= 1) return false;
      return new Date(o.createdAt).getTime() <= cutoff;
    });
  },

  // ---- CLAIM GUEST ORDERS ----
  async claimGuestOrders(userId: string, email?: string | null, phone?: string | null): Promise<number> {
    if (!email && !phone) return 0;
    const cleanEmail = email ? email.trim().toLowerCase() : null;
    const cleanPhone = phone ? phone.replace(/\D/g, "") : null;

    const res = await query(
      `UPDATE orders
       SET user_id = $1
       WHERE (user_id IS NULL OR user_id = 'u_guest' OR user_id LIKE 'usr_%')
         AND (
           ($2::text IS NOT NULL AND customer_email ILIKE $2)
           OR ($3::text IS NOT NULL AND phone = $3)
         )
       RETURNING id`,
      [userId, cleanEmail, cleanPhone]
    );

    if (res && res.rowCount !== null) {
      return res.rowCount;
    }

    let claimed = 0;
    for (const o of localCache.orders.values()) {
      const isGuestOrUser = !o.userId || o.userId === "u_guest" || o.userId.startsWith("usr_");
      const emailMatch = Boolean(cleanEmail && o.customerEmail?.toLowerCase() === cleanEmail);
      const phoneMatch = Boolean(cleanPhone && o.customerPhone?.replace(/\D/g, "") === cleanPhone);
      if (isGuestOrUser && (emailMatch || phoneMatch)) {
        o.userId = userId;
        claimed += 1;
      }
    }
    return claimed;
  },

  // ---- PAYMENTS ----
  async findPaymentByTransactionId(transactionId: string): Promise<DBPayment | null> {
    const txn = transactionId.trim();
    if (!txn) return null;

    const res = await query(
      `SELECT txnid, order_id, part, amount, status, mode, created_at
       FROM payments
       WHERE txnid = $1 OR easepayid = $1
       LIMIT 1`,
      [txn]
    );
    if (res && res.rows.length > 0) {
      const r = res.rows[0];
      return {
        id: r.txnid,
        orderId: r.order_id,
        paymentType: (r.part as "advance" | "balance" | "full") || "advance",
        amount: Number(r.amount) || 0,
        gateway: r.mode || "razorpay",
        status: (r.status as DBPayment["status"]) || "success",
        transactionId: r.txnid,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      };
    }

    for (const pay of localCache.payments.values()) {
      if (pay.transactionId === txn) return pay;
    }
    return null;
  },

  async recordPayment(p: {
    orderId: string;
    paymentType: "advance" | "balance" | "full";
    amount: number;
    gateway?: string;
    transactionId?: string;
  }): Promise<DBPayment> {
    const payId = `PAY-${Date.now().toString(36).toUpperCase()}`;
    const txn = p.transactionId || `RZP_${Date.now()}`;
    const gateway = p.gateway || "razorpay";

    await query(
      `INSERT INTO payments (txnid, order_id, part, amount, status, mode, easepayid, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       ON CONFLICT (txnid) DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
      [txn, p.orderId, p.paymentType, String(p.amount), "success", gateway, txn]
    );

    for (const existing of localCache.payments.values()) {
      if (existing.transactionId === txn) {
        existing.status = "success";
        return existing;
      }
    }

    const payment: DBPayment = {
      id: payId,
      orderId: p.orderId,
      paymentType: p.paymentType,
      amount: p.amount,
      gateway,
      status: "success",
      transactionId: txn,
      createdAt: new Date().toISOString(),
    };
    localCache.payments.set(payment.id, payment);
    return payment;
  },

  // ---- INVOICES ----
  async createInvoice(order: DBOrder): Promise<DBInvoice> {
    const invNumber = `INV-${new Date().getFullYear()}-${order.id.slice(-4)}`;
    const invId = `inv_${order.id}`;
    const now = new Date().toISOString();

    await query(
      `INSERT INTO invoices (
        id, order_id, invoice_number, amount, advance_paid, balance_paid,
        customer_name, customer_email, customer_phone, html_content, sent_to_email, sent_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
      ON CONFLICT (id) DO UPDATE SET
        amount = EXCLUDED.amount,
        advance_paid = EXCLUDED.advance_paid,
        balance_paid = EXCLUDED.balance_paid`,
      [
        invId,
        order.id,
        invNumber,
        order.totalPrice,
        order.advanceAmount,
        order.balanceAmount,
        order.customerName,
        order.customerEmail,
        order.customerPhone,
        "",
        order.customerEmail,
      ]
    );

    await query(`UPDATE orders SET invoice_no = $1 WHERE id = $2`, [invNumber, order.id]);

    const invoice: DBInvoice = {
      id: invId,
      orderId: order.id,
      invoiceNumber: invNumber,
      amount: order.totalPrice,
      advancePaid: order.advanceAmount,
      balancePaid: order.balanceAmount,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      htmlContent: "",
      sentToEmail: order.customerEmail,
      sentAt: now,
      createdAt: now,
    };
    localCache.invoices.set(invoice.id, invoice);
    return invoice;
  },

  async getInvoiceByOrder(orderId: string): Promise<DBInvoice | null> {
    const res = await query(`SELECT * FROM invoices WHERE order_id = $1 LIMIT 1`, [orderId]);
    if (res && res.rows.length > 0) {
      return mapRowToInvoice(res.rows[0]);
    }
    for (const inv of localCache.invoices.values()) {
      if (inv.orderId === orderId) return inv;
    }
    return null;
  },
};

function mapRowToProduct(r: Record<string, any>): DBProduct {
  const basePrice = Number(r.price) || 0;
  let parsedSizes: DBProductSize[] = [];
  try {
    if (typeof r.sizes === "string") {
      parsedSizes = JSON.parse(r.sizes);
    } else if (Array.isArray(r.sizes)) {
      parsedSizes = r.sizes;
    }
  } catch {
    parsedSizes = [];
  }

  if (parsedSizes.length === 0 && (r.category === "Dogs" || r.category === "Cats" || r.category === "Pets")) {
    parsedSizes = [
      { id: r.category === "Cats" ? "cat-5" : "dog-5", label: "5-inch · Custom Miniature", price: 2600, popular: true },
      { id: r.category === "Cats" ? "cat-6" : "dog-6", label: "6-inch · Collector Miniature", price: 3300 },
    ];
  }

  const rawAdv = Number(r.advance_pct);
  const advancePct = Number.isFinite(rawAdv) && rawAdv >= 10 && rawAdv <= 100 ? Math.round(rawAdv) : 75;

  return {
    id: r.id,
    title: r.name || r.title || "Custom 3D Miniature",
    category: r.category || "Dogs",
    tagline: r.tagline || "",
    description: r.description || "",
    imageUrl: r.image || "/images/cat-figurine-card.jpg",
    basePrice,
    advancePct,
    isActive: r.active !== false,
    sizes: parsedSizes,
    craftingDays: 8,
    shippingDays: 6,
  };
}

function mapRowToOrder(r: Record<string, any>): DBOrder {
  const rawPrice = r.price !== undefined && r.price !== null ? r.price : r.total_price;
  const { totalPrice, advancePct, advanceAmount, balanceAmount } = computePaymentSplit(
    Number(rawPrice) || 0,
    Number(r.advance_pct) || 75
  );

  const parsedPhotos = parseJsonArray(r.photos);
  const parsedPhotoKeys = parseJsonArray(r.photo_keys);

  let parsedEvents: DBOrderEvent[] = [];
  try {
    if (typeof r.events === "string") parsedEvents = JSON.parse(r.events);
    else if (Array.isArray(r.events)) parsedEvents = r.events;
  } catch {
    parsedEvents = [];
  }

  let parsedItems: OrderItem[] = [];
  try {
    if (typeof r.items === "string") parsedItems = JSON.parse(r.items);
    else if (Array.isArray(r.items)) parsedItems = r.items;
  } catch {
    parsedItems = [];
  }

  return {
    id: r.id,
    trackingToken: r.tracking_token || r.id,
    userId: r.user_id,
    customerName: r.customer_name || "Customer",
    customerEmail: r.customer_email || null,
    customerPhone: r.phone || r.customer_phone || null,
    source: r.source || "web",
    title: r.title || "Custom 3D Figurine",
    category: r.category as Category,
    subjectName: r.subject_name || "",
    tagText: r.tag_text || "",
    description: r.description || r.notes || "",
    photos: parsedPhotos,
    photoKeys: parsedPhotoKeys,
    size: r.size || "Standard",
    material: r.material || DEFAULT_MATERIAL,
    city: r.city || "Pan India",
    status: (r.status as OrderStatus) || "photos_received",
    totalPrice,
    advancePct,
    advanceAmount,
    balanceAmount,
    advancePaid: Boolean(r.advance_paid),
    balancePaid: Boolean(r.balance_paid),
    timelineDays: Number(r.timeline_days) || DEFAULT_TIMELINE_DAYS,
    approvalVideoUrl: r.demo_video || null,
    proofVideoPath: r.proof_video_path || null,
    proofVideoProvider: r.proof_video_provider || null,
    deliveredAt: r.delivered_at ? new Date(r.delivered_at).toISOString() : null,
    proofVideoDeletedAt: r.proof_video_deleted_at ? new Date(r.proof_video_deleted_at).toISOString() : null,
    photosPurgedAt: r.photos_purged_at ? new Date(r.photos_purged_at).toISOString() : null,
    approvalPhotos: Array.isArray(r.approval_photos) ? r.approval_photos : [],
    studioNotes: r.demo_note || r.studio_notes || "",
    revisionCount: Number(r.revision_count) || 0,
    trackingNumber: r.tracking_id || null,
    courierPartner: r.courier || "BlueDart Express",
    items: parsedItems,
    events: parsedEvents,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString(),
  };
}

function mapRowToUser(r: Record<string, any>): DBUser {
  return {
    id: r.id,
    name: r.name || "Customer",
    email: r.email || null,
    phone: r.phone || null,
    city: r.city || "",
    pincode: r.pincode || "",
    address: r.address || "",
    password: r.password_hash || r.password || "",
    role: (r.role as Role) || "customer",
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  };
}

function mapRowToInvoice(r: Record<string, any>): DBInvoice {
  return {
    id: r.id,
    orderId: r.order_id,
    invoiceNumber: r.invoice_number,
    amount: Number(r.amount) || 0,
    advancePaid: Number(r.advance_paid) || 0,
    balancePaid: Number(r.balance_paid) || 0,
    customerName: r.customer_name || "Customer",
    customerEmail: r.customer_email || null,
    customerPhone: r.customer_phone || null,
    htmlContent: r.html_content || "",
    sentToEmail: r.sent_to_email || null,
    sentAt: r.sent_at ? new Date(r.sent_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  };
}
