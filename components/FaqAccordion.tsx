"use client";
import { useState, useId } from "react";
import { Minus, Plus } from "lucide-react";
import { FAQS } from "@/lib/catalog";

export default function FaqAccordion() {
  const [open,setOpen]=useState<number|null>(null);
  const id=useId();
  return <div className="mx-auto max-w-3xl divide-y divide-charcoal/10 border-y border-charcoal/15">
    {FAQS.map(({q,a},i)=><div key={q}>
      <button type="button" aria-expanded={open===i} aria-controls={id+i}
        className="flex w-full items-center gap-3 py-4 pr-12 md:pr-2 text-left font-medium text-[15px] sm:text-base hover:text-rosegold-dark aria-expanded:text-rosegold-dark"
        onClick={()=>setOpen(open===i?null:i)}>
        {open===i?<Minus aria-hidden className="shrink-0" size={18}/>:<Plus aria-hidden className="shrink-0" size={18}/>}
        {q}
      </button>
      <p id={id+i} hidden={open!==i} className="pl-[30px] pr-8 pb-5 text-sm leading-relaxed text-charcoal-soft">{a}</p>
    </div>)}
  </div>;
}
