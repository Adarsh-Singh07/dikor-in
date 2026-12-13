import { NextRequest } from "next/server";
import { dikorDB, type DBProductSize } from "@/lib/db";
import { getSessionUser, json, err } from "@/lib/api-lib";

const VALID_CATEGORIES = ["Dogs", "Cats", "Gifting"];

export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin unauthorized", 403);

  const products = await dikorDB.getProducts(true);
  return json({ products });
}

export async function POST(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin unauthorized", 403);

  const body = await req.json().catch(() => ({}));
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "Gifting";

  if (!title) return err("Product title is required", 400);
  if (!VALID_CATEGORIES.includes(category)) {
    return err("Category must be Dogs, Cats, or Gifting", 400);
  }

  const basePriceNum = Number(body.basePrice);
  const basePrice = Number.isFinite(basePriceNum) && basePriceNum >= 0 ? Math.round(basePriceNum) : 0;

  const advancePctNum = Number(body.advancePct);
  const advancePct =
    Number.isFinite(advancePctNum) && advancePctNum >= 10 && advancePctNum <= 100
      ? Math.round(advancePctNum)
      : 75;

  const sizes: DBProductSize[] = Array.isArray(body.sizes)
    ? body.sizes
        .filter((s: unknown) => s && typeof s === "object")
        .map((s: Record<string, unknown>, idx: number) => ({
          id: typeof s.id === "string" && s.id.trim() ? s.id.trim() : `size-${idx + 1}`,
          label: typeof s.label === "string" && s.label.trim() ? s.label.trim() : "Standard",
          price: s.price !== null && s.price !== undefined && Number.isFinite(Number(s.price)) ? Math.round(Number(s.price)) : null,
          popular: Boolean(s.popular),
        }))
    : [];

  const product = await dikorDB.createProduct({
    title,
    category,
    tagline: typeof body.tagline === "string" ? body.tagline.trim() : "",
    description: typeof body.description === "string" ? body.description.trim() : "",
    imageUrl: typeof body.imageUrl === "string" && body.imageUrl.trim() ? body.imageUrl.trim() : "/images/decor.webp",
    basePrice,
    advancePct,
    sizes,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
  });

  return json({ product }, 201);
}

export async function PATCH(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin unauthorized", 403);

  const body = await req.json().catch(() => ({}));
  const { id, basePrice, advancePct, sizes, title, category, tagline, description, imageUrl, isActive } = body;
  if (!id) return err("Product ID required", 400);

  if (category !== undefined && !VALID_CATEGORIES.includes(String(category))) {
    return err("Category must be Dogs, Cats, or Gifting", 400);
  }

  const parsedPrice = basePrice !== undefined ? Number(basePrice) : undefined;
  if (parsedPrice !== undefined && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
    return err("Base price must be 0 or higher", 400);
  }

  const parsedAdv = advancePct !== undefined ? Number(advancePct) : undefined;
  if (parsedAdv !== undefined && (!Number.isFinite(parsedAdv) || parsedAdv < 10 || parsedAdv > 100)) {
    return err("Advance percentage must be between 10 and 100", 400);
  }

  const ok = await dikorDB.updateProduct(String(id), {
    basePrice: parsedPrice !== undefined ? Math.round(parsedPrice) : undefined,
    advancePct: parsedAdv !== undefined ? Math.round(parsedAdv) : undefined,
    sizes: Array.isArray(sizes) ? sizes : undefined,
    title: typeof title === "string" && title.trim() ? title.trim() : undefined,
    category: category !== undefined ? String(category) : undefined,
    tagline: typeof tagline === "string" ? tagline.trim() : undefined,
    description: typeof description === "string" ? description.trim() : undefined,
    imageUrl: typeof imageUrl === "string" && imageUrl.trim() ? imageUrl.trim() : undefined,
    isActive: isActive !== undefined ? Boolean(isActive) : undefined,
  });

  if (!ok) return err("Failed to update product", 500);
  const products = await dikorDB.getProducts(true);
  const product = products.find((p) => p.id === String(id)) || null;
  return json({ success: true, product });
}

export async function DELETE(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin unauthorized", 403);

  const queryId = req.nextUrl.searchParams.get("id");
  const permanent = req.nextUrl.searchParams.get("permanent") === "1";
  const body = await req.json().catch(() => ({}));
  const id = queryId || (typeof body.id === "string" ? body.id : "");
  if (!id) return err("Product ID required", 400);

  const ok = await dikorDB.deleteProduct(String(id), permanent || Boolean(body.permanent));
  if (!ok) return err("Failed to delete product", 500);
  return json({ success: true });
}
