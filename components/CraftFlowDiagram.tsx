import { FLOW_STEPS } from "@/lib/catalog";
export default function CraftFlowDiagram() {
  return (
    <ol className="grid gap-4">
      {FLOW_STEPS.map((s) => (
        <li key={s.n} className="flex items-start gap-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-charcoal text-sm text-cream">
            {s.n}
          </span>
          <div>
            <h2 className="font-semibold">{s.title}</h2>
            <p className="text-sm leading-relaxed text-charcoal-soft">{s.copy}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
