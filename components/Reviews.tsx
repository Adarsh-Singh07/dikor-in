"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { REVIEWS, type Review } from "@/lib/reviews";

const listing = "ChIJr8ErDwNZGjkRoO-mwZ4T_UI";
// Short excerpts verified on DIKOR's Google Maps profile on 24 December 2026.
type Entry = Review & {rating?:number; profile?:string};
const google: Entry[] = [
 {handle:"Sonum Dhupar", quote:"Absolutely love the 3D miniatures and I have ordered them for all my dogs.",context:"Google review",rating:5,date:"Dec 2026"},
 {handle:"Fiza Khan", quote:"you made it with so much love",context:"Google review",rating:5,date:""},
 {handle:"Seemi Bharti", quote:"Absolutely adorable miniature dogs!",context:"Google review",rating:5,date:"Dec 2026"}
];
export default function Reviews({ page=false }: {page?:boolean}) {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{x:number; left:number}|null>(null);
  const [filter,setFilter]=useState("Google");
  const [live,setLive]=useState<{reviews:Entry[];rating:number;count:number}|null>(null);
  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/reviews",{signal:controller.signal}).then(async res=>{
      if(res.status!==200)return;
      const data=await res.json();
      if(data.reviews?.length && data.rating && data.count)setLive(data);
    }).catch(()=>{ /* Offline visitors still see selected excerpts. */ });
    return ()=>controller.abort();
  },[]);
  const reviews:Entry[]=filter==="Google" ? live?.reviews ?? google : REVIEWS.filter(r=>filter==="All" || (/pet|dog|cat/i.test(r.context) ? "Pets":"Gifts")===filter);
  const Title=page?"h1":"h2";
  function move(dir:number){
    const el=rail.current;
    if (!el?.firstElementChild) return;
    el.scrollBy({left:dir*(el.firstElementChild.clientWidth+18),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  return <section className="bg-blush/45 py-8 md:py-12" aria-label="Customer testimonials">
    <div className="mx-auto max-w-5xl px-4">
      <div className="flex items-center justify-between gap-2">
        <Title className="font-display text-2xl sm:text-4xl">Customer reviews</Title>
        <div className={reviews.length<=3?"flex lg:hidden":"flex"}>
          {[-1,1].map(d=><button key={d} type="button" onClick={()=>move(d)} aria-label={d===1?"Next review":"Previous review"}
            className="grid size-11 place-items-center rounded-md hover:bg-white text-rosegold-dark lg:disabled:hidden">
            {d===1?<ArrowRight size={20}/>:<ArrowLeft size={20}/>}
          </button>)}
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-x-5 border-b border-charcoal/15">{(page?["Google","All","Pets","Gifts"]:["Google","All"]).map(f=><button type="button" key={f} aria-pressed={filter===f}
        className="min-h-11 text-sm border-b-2 border-transparent aria-pressed:border-charcoal aria-pressed:font-semibold" onClick={()=>{setFilter(f);rail.current?.scrollTo(0,0)}}>{f==="All"?"Instagram":f}</button>)}</div>
      {filter==="Google" && <p className="mb-3 text-sm text-charcoal-soft">
        {live ? live.rating.toFixed(1)+" out of 5 · "+live.count+" reviews" : "Selected reviews"} · Google Maps
      </p>}
      <div ref={rail} tabIndex={0} role="region" aria-label={filter==="Google"?"Google reviews":"Instagram reviews"} data-lenis-prevent-horizontal
        className="mt-1 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-4 cursor-grab active:cursor-grabbing [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerDown={e=>{
          if(e.pointerType!=="mouse"||e.button!==0)return;
          const el=e.currentTarget;
          el.setPointerCapture(e.pointerId);
          el.style.scrollSnapType="none";
          drag.current={x:e.clientX,left:el.scrollLeft};
        }}
        onPointerMove={e=>{if(drag.current)e.currentTarget.scrollLeft=drag.current.left+drag.current.x-e.clientX}}
        onLostPointerCapture={e=>{drag.current=null;e.currentTarget.style.scrollSnapType=""}}>
        {reviews.map(r=><figure key={r.handle+"-"+r.quote} className="flex w-[88%] shrink-0 snap-start select-none flex-col rounded-md border border-charcoal/10 bg-[#fffcf7] p-5 sm:w-[46%] lg:w-[calc((100%-2rem)/3)]">
          {r.rating || r.stars ? <span role="img" aria-label={(r.rating || 5)+" out of 5 stars"} className="tracking-wider text-[#946313]">
            {"★".repeat(r.rating || 5)}{"☆".repeat(5-(r.rating || 5))}
          </span> : <p className="text-sm text-charcoal-soft">{r.context}</p>}
          <blockquote className="my-4 flex-1 text-base leading-relaxed text-charcoal">“{r.quote}”</blockquote>
          <figcaption className="flex flex-wrap justify-between gap-1 border-t border-charcoal/10 pt-3 text-xs text-charcoal-soft">
            <span className="font-semibold">{r.profile?<a href={r.profile} onPointerDown={e=>e.stopPropagation()} target="_blank" rel="noreferrer" className="underline">{r.handle}</a>:r.handle?(filter==="Google"?"":"@")+r.handle:"Instagram"}</span><span>{r.date}</span>
          </figcaption>
        </figure>)}
      </div>
      <div className="flex flex-wrap gap-x-6 text-sm font-medium underline underline-offset-4 pr-12">
        {!page && <Link className="py-3" href="/testimonials">All reviews</Link>}
        {listing && <a className="py-3" href={"https://search.google.com/local/writereview?placeid="+encodeURIComponent(listing)} target="_blank" rel="noreferrer">Write a Google review</a>}
      </div>
    </div>
  </section>
}
