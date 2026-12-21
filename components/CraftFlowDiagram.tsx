import { Camera, PackageCheck, Paintbrush, Ruler, Video } from "lucide-react";
import { FLOW_STEPS } from "@/lib/catalog";

const icons = [Ruler, Camera, Paintbrush, Video, PackageCheck];

export default function CraftFlowDiagram() {
  return (
    <ol className="grid gap-3 sm:gap-4">
      {FLOW_STEPS.map(({ n, title, copy }, index) => {
        const Icon = icons[index] ?? PackageCheck;
        return (
          <li
            key={n}
            className="relative flex items-start gap-3 after:absolute after:bottom-[-12px] after:left-4 after:top-8 after:border-l after:border-gold/50 last:after:hidden sm:after:bottom-[-16px]"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-charcoal text-gold-light">
              <Icon size={16} aria-hidden />
            </span>
            <div>
              <h3 className="text-sm font-semibold sm:text-base">
                {n}. {title}
              </h3>
              <p className="text-[13px] leading-5 text-charcoal-soft sm:text-sm">{copy}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
