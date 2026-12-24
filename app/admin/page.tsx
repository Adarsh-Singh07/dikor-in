import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server-auth";

export default async function AdminPage({searchParams}: {
  searchParams: Promise<{tab?: string | string[]}>
}) {
  await requireUser("admin");
  const {tab} = await searchParams;
  redirect(typeof tab === "string" && tab !== "orders"
    ? "/dashboard?tab=" + encodeURIComponent(tab) : "/dashboard");
}
