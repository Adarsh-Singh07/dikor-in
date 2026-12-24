import Link from "next/link";
import { requireUser } from "@/lib/server-auth";
import { db } from "@/lib/store";
import { dikorDB } from "@/lib/db";
import AdminDashboardView from "@/components/AdminDashboardView";
import CustomerDashboardView from "@/components/CustomerDashboardView";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return <div className="account-page mx-auto max-w-5xl px-4 pb-24 pt-24 sm:px-8 md:pt-32">
    <DashboardContent />
    <nav aria-label="More from DIKOR" className="mt-8 flex flex-wrap gap-x-5 border-t border-charcoal/15 pr-14 text-sm text-charcoal-soft">
      <Link className="py-4 hover:underline" href="/profile">Profile</Link>
      <Link className="py-4 hover:underline" href="/gallery">Gallery</Link>
      <Link className="py-4 hover:underline" href="/testimonials">Testimonials</Link>
    </nav>
  </div>;
}

async function DashboardContent() {
  const me = await requireUser();
  if (me.role === "admin") {
    const [orders, products, videos, photos] = await Promise.all([
      dikorDB.getOrders(),
      dikorDB.getProducts(true),
      dikorDB.getOrdersWithExpiredProofVideos(7).catch(() => []),
      dikorDB.getOrdersWithPurgeablePhotos(30).catch(() => []),
    ]);
    return <AdminDashboardView initialOrders={orders} initialProducts={products}
      initialExpiredVideos={videos} initialPurgeablePhotos={photos} />;
  }
  const orders = await db.getOrdersByUser(me.id, me.email, me.phone);
  return <CustomerDashboardView initialOrders={orders} />;
}
