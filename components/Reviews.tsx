"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { REVIEWS } from "@/lib/reviews";

const listing = "ChIJr8ErDwNZGjkRoO-mwZ4T_UI";
// Short excerpts verified on DIKOR's Google Maps profile on 24 December 2026.
const google = [
 {handle:"Sonum Dhupar", quote:"Absolutely love the 3D miniatures and I have ordered them for all my dogs.",context:"Google review",date:"Dec 2026"},
 {handle:"Fiza Khan", quote:"you made it with so much love",context:"Google review",date:""},
 {handle:"Seemi Bharti", quote:"Absolutely adorable miniature dogs!",context:"Google review",date:"Dec 2026"}
];
const maps = "https://www.google.com/maps/search/?api=1&query=DIKOR+Qanimo+Jalandhar" +
  (listing ? "&query_place_id=" + encodeURIComponent(listing) : "");

export default function Reviews({ page=false }: {page?:boolean}) {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{x:number; left:number}|null>(null);
  const [filter,setFilter]=useState("All");
  const reviews=filter==="Google" ? google : REVIEWS.filter(r=>filter==="All" || (/pet|dog|cat/i.test(r.context) ? "Pets":"Gifts")===filter);
  const Title=page?"h1":"h2";
  function move(dir:number){
    const el=rail.current;
    if (!el?.firstElementChild) return;
    el.scrollBy({left:dir*(el.firstElementChild.clientWidth+18),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  return <section className="bg-blush/45 py-8 md:py-12" aria-label="Customer testimonials">
    <div className="mx-auto max-w-5xl px-4">
      <div className="flex items-center justify-between gap-2">
        <Title className="font-display text-2xl sm:text-4xl">Customer stories</Title>
        <div className="flex">
          {[-1,1].map(d=><button key={d} type="button" onClick={()=>move(d)} aria-label={d===1?"Next review":"Previous review"}
            className="grid size-11 place-items-center rounded-full hover:bg-white text-rosegold-dark">
            {d===1?<ArrowRight size={20}/>:<ArrowLeft size={20}/>}
          </button>)}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5">{(page?["All","Pets","Gifts","Google"]:["All","Google"]).map(f=><button type="button" key={f} aria-pressed={filter===f}
        className="min-h-11 text-sm aria-pressed:underline underline-offset-4" onClick={()=>{setFilter(f);rail.current?.scrollTo(0,0)}}>{f==="All"?"Instagram":f}</button>)}</div>
      <div ref={rail} tabIndex={0} role="region" aria-label={filter==="Google"?"Google reviews":"Instagram reviews"} data-lenis-prevent-horizontal
        className="mt-1 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-4 cursor-grab active:cursor-grabbing [scrollbar-width:thin] [scrollbar-color:#975560_transparent]"
        onPointerDown={e=>{
          if(e.pointerType!=="mouse"||e.button!==0)return;
          const el=e.currentTarget;
          el.setPointerCapture(e.pointerId);
          el.style.scrollSnapType="none";
          drag.current={x:e.clientX,left:el.scrollLeft};
        }}
        onPointerMove={e=>{if(drag.current)e.currentTarget.scrollLeft=drag.current.left+drag.current.x-e.clientX}}
        onLostPointerCapture={e=>{drag.current=null;e.currentTarget.style.scrollSnapType=""}}>
        {reviews.map(r=><figure key={r.quote} className="flex w-[88%] shrink-0 snap-start select-none flex-col rounded-xl border border-charcoal/10 bg-[#fffcf7] p-5 sm:w-[46%] lg:w-[calc((100%-2rem)/3)]">
          <p className="text-xs text-rosegold-dark font-medium">{filter==="Google"?"Google · 5/5":r.context}</p>
          <blockquote className="my-4 flex-1 text-base leading-relaxed text-charcoal">“{r.quote}”</blockquote>
          <figcaption className="flex flex-wrap justify-between gap-1 border-t border-charcoal/10 pt-3 text-xs text-charcoal-soft">
            <span className="font-semibold">{r.handle?(filter==="Google"?"":"@")+r.handle:"Instagram"}</span><span>{r.date}</span>
          </figcaption>
        </figure>)}
      </div>
      <div className="flex flex-wrap gap-x-6 text-sm font-medium underline underline-offset-4 pr-12">
        {!page && <Link className="py-3" href="/testimonials">All customer stories</Link>}
        <a className="py-3" href={maps} target="_blank" rel="noreferrer">Read on Google Maps</a>
        {listing && <a className="py-3" href={"https://search.google.com/local/writereview?placeid="+encodeURIComponent(listing)} target="_blank" rel="noreferrer">Write a Google review</a>}
      </div>
    </div>
  </section>
}
