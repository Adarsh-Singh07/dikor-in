import Link from "next/link";
import { ArrowLeft, Camera, ListOrdered, Ruler, Truck } from "lucide-react";
import { DELIVERY_WINDOW_TEXT, whatsappOrderLink } from "@/lib/catalog";
import CraftFlowDiagram from "./CraftFlowDiagram";
import DeliveryEstimator from "./DeliveryEstimator";
import PhotoGuide from "./PhotoGuide";
import SizeGuide from "./SizeGuide";

export type GuideParams = { from?: string; step?: string };

export default function OrderingGuide({ params, full = false }: { params: GuideParams; full?: boolean }) {
  const resume = params.from === "order";
  const action = (
    <Link
      href={resume ? "/order?resume=1" : "/order"}
      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-charcoal px-3 text-xs font-semibold sm:px-4 sm:text-sm text-cream hover:bg-black"
    >
      {resume && <ArrowLeft size={16} aria-hidden />}
      {resume ? "Return to order" : "Order yours"}
    </Link>
  );
  const links = [
    ...(full ? [{ id: "process", label: "Steps", icon: ListOrdered }] : []),
    { id: "size-guide", label: "Sizes", icon: Ruler },
    { id: "photo-guide", label: "Photos", icon: Camera },
    ...(full ? [{ id: "delivery-guide", label: "Delivery", icon: Truck }] : []),
  ];
  return (
    <div className="mx-auto flex max-w-4xl flex-col px-4 min-[960px]:pb-20 pt-[calc(5rem+env(safe-area-inset-top))] sm:px-6 md:pt-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-[1.75rem] leading-tight sm:text-4xl">
          {full ? "How to order" : "Size & photo guide"}
        </h1>
        {full && action}
      </div>
      <nav
        aria-label="Guide sections"
        className="help-dock sticky z-20 flex items-center justify-between gap-1 border-y border-charcoal/15 bg-cream min-[960px]:top-[calc(4rem+env(safe-area-inset-top))] min-[960px]:my-3 min-[960px]:py-1"
      >
        {links.map(({ id, label, icon: Icon }) => (
          <a
            href={`#${id}`}
            key={id}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg text-xs font-semibold hover:bg-cream-dark max-sm:flex-col max-sm:gap-0.5 sm:gap-2 sm:text-sm"
          >
            <Icon aria-hidden size={15} className="text-rosegold-dark" /> {label}
          </a>
        ))}
        {resume && !full && action}
      </nav>
      <div className="space-y-7 pt-2 sm:space-y-10">
        {full && (
          <section id="process" className="guide-section">
            <h2 className="mb-4 font-display text-2xl sm:text-3xl">Order process</h2>
            <CraftFlowDiagram />
          </section>
        )}
        <SizeGuide />
        <PhotoGuide />
        <section className="border-y border-charcoal/15 py-4">
          <h2 className="font-display text-xl">Sharing your photos</h2>
          <p className="mt-1 text-sm leading-relaxed text-charcoal-soft">
            Sign in to upload several photos together at checkout or add them later in My orders. If you’re
            missing an angle, send what you have and we’ll let you know what else would help.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            {action}
            <a
              className="inline-flex min-h-11 items-center text-sm font-semibold text-rosegold-dark underline underline-offset-4"
              href={whatsappOrderLink("Hi DIKOR! I’d like to share photos and order a keepsake.")}
            >
              Order on WhatsApp
            </a>
          </div>
        </section>
        {full ? (
          <section id="delivery-guide" className="guide-section">
            <h2 className="mb-3 font-display text-2xl sm:text-3xl">Delivery in {DELIVERY_WINDOW_TEXT}</h2>
            <DeliveryEstimator compact />
          </section>
        ) : (
          <Link
            href={resume ? "/how-to-order?from=order#process" : "/how-to-order"}
            className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
          >
            View the order process and delivery times
          </Link>
        )}
      </div>
    </div>
  );
}
