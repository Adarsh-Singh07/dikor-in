import { getUserOptional } from "@/lib/server-auth";
import OrderDetail from "@/components/OrderDetail";

export const dynamic = "force-dynamic";

export default async function CustomerOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getUserOptional();
  return <OrderDetail id={(await params).id} backHref={me ? "/dashboard" : "/"} />;
}
