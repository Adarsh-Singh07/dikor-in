import { requireUser } from "@/lib/server-auth";
import { dikorDB } from "@/lib/db";
import AdminDashboardView from "@/components/AdminDashboardView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const me = await requireUser("admin");
  const [orders, products, expiredVideos, purgeablePhotos] = await Promise.all([
    dikorDB.getOrders(),
    dikorDB.getProducts(true),
    dikorDB.getOrdersWithExpiredProofVideos(7).catch(() => []),
    dikorDB.getOrdersWithPurgeablePhotos(30).catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-24 sm:px-6 md:px-8 md:pt-28">
      <AdminDashboardView
        initialOrders={orders}
        initialProducts={products}
        adminName={me.name}
        initialExpiredVideos={expiredVideos}
        initialPurgeablePhotos={purgeablePhotos}
      />
    </div>
  );
}
