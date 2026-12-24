import { redirect } from "next/navigation";
import OrderingGuide, { type GuideParams } from "@/components/OrderingGuide";

export default async function HowToOrder({ searchParams: input }: { searchParams: Promise<GuideParams> }) {
  const searchParams=await input;
  // Keep older links from the size and upload steps working.
  if (searchParams.step === "2" || searchParams.step === "3") {
    const section = searchParams.step === "2" ? "size-guide" : "photo-guide";
    const query = searchParams.from === "order" ? "?from=order" : "";
    redirect(`/size-and-photo-guide${query}#${section}`);
  }
  return <OrderingGuide params={searchParams} full />;
}
