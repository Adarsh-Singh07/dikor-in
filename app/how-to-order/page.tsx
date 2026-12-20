import Link from "next/link";
import PhotoGuide from "@/components/PhotoGuide";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { whatsappOrderLink } from "@/lib/catalog";
export default function HowToOrder({ searchParams }: { searchParams: { from?: string } }) {
  const resume = searchParams.from === "order";
  const action = (
    <Link
      href={resume ? "/order?resume=1" : "/order"}
      className="inline-flex min-h-11 items-center rounded-lg bg-charcoal px-5 text-sm font-semibold text-cream"
    >
      {resume ? "Return to your order" : "Order yours"}
    </Link>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-7 px-4 pb-28 pt-24">
      <h1 className="font-display text-4xl">How to order</h1>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
        <li>
          Choose a piece. The 5-inch size fits a desk. Choose 6 inches for more detail. Add a name, notes and
          quantity.
        </li>
        <li>
          Sign in to add photos now or later in My orders. Guests can{" "}
          <a className="underline" href={whatsappOrderLink("Hi DIKOR! I’d like to order a keepsake.")}>
            order on WhatsApp
          </a>
          .
        </li>
        <li>Pay in full before crafting. For custom gifts, we’ll confirm your quote first.</li>
        <li>Expect updates and a video on WhatsApp. Reply to approve or request changes before shipping.</li>
      </ol>
      <PhotoGuide />
      {action}
      <p className="text-sm">Allow about 8 days for crafting and 3–9 days for delivery in India.</p>
      <DeliveryEstimator compact />
    </div>
  );
}
