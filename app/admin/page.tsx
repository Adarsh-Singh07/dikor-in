import { requireUser } from "@/lib/server-auth";
import { dikorDB } from "@/lib/db";
import { getStorageUsageSummary } from "@/lib/storage";
import AdminDashboardView from "@/components/AdminDashboardView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const me = await requireUser("admin");
  const [orders, products, expiredVideos, purgeablePhotos, storageSummary] = await Promise.all([
    dikorDB.getOrders(),
    dikorDB.getProducts(true),
    dikorDB.getOrdersWithExpiredProofVideos(7).catch(() => []),
    dikorDB.getOrdersWithPurgeablePhotos(30).catch(() => []),
    getStorageUsageSummary().catch(() => null),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8">
      <AdminDashboardView
        initialOrders={orders}
        initialProducts={products}
        adminName={me.name}
        initialExpiredVideos={expiredVideos}
        initialPurgeablePhotos={purgeablePhotos}
        initialStorageSummary={storageSummary}
      />
    </div>
  );
}
