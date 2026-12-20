import Link from "next/link";
import CraftFlowDiagram from "@/components/CraftFlowDiagram";
export const metadata = { title: "How it works" };
export default function Process() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 pb-24 pt-28">
      <h1 className="font-display text-4xl">How it works</h1>
      <CraftFlowDiagram />
      <Link className="inline-block py-3 underline" href="/how-to-order#photo-guide">
        Photo guide
      </Link>
      <Link className="ml-6 inline-block py-3 underline" href="/order">
        Order yours →
      </Link>
    </div>
  );
}
