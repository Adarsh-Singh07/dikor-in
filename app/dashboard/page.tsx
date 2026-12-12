import { requireUser } from "@/lib/server-auth";
import { db } from "@/lib/store";
import CustomerDashboardView from "@/components/CustomerDashboardView";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const me = await requireUser("customer");
  const orders = await db.getOrdersByUser(me.id, me.email, me.phone);

  return <CustomerDashboardView initialOrders={orders} customerName={me.name} />;
}
