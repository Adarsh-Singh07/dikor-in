import { dikorDB } from "@/lib/db";
import { json } from "@/lib/api-lib";

export const dynamic = "force-dynamic";

// GET /api/products : public active catalog for Storefront, Order Builder, and Gallery
export async function GET() {
  const products = await dikorDB.getProducts(false);
  return json({ products });
}
