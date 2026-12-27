import { dikorDB } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/products : public active catalog for Storefront, Order Builder, and Gallery
export async function GET() {
  const products = await dikorDB.getProducts(false);
  return new Response(JSON.stringify({ products }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
