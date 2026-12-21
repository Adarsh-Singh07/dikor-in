"use client";

import BaseNote from "@/components/BaseNote";
import Image from "next/image";
import { useEffect, useState } from "react";
import { PRODUCT_SIZES, inr } from "@/lib/catalog";
import type { DBProduct } from "@/lib/db";

const sizes = PRODUCT_SIZES.filter((size) => size.category === "Dogs");

export default function SizeGuide() {
  const [products, setProducts] = useState<DBProduct[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/products", { cache: "no-store", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.products)) setProducts(data.products);
      })
      .catch(() => {}); // The comparison still works without live prices.
    return () => controller.abort();
  }, []);

  return (
    <section id="size-guide" className="guide-section">
      <h2 className="font-display text-2xl sm:text-3xl">Compare sizes</h2>
      <p className="mt-1 text-sm leading-5 text-charcoal-soft">
        Choose 5 inches for a desk or small shelf. The 6-inch version is 20% taller, with more room for fine
        details like fur and whiskers.
      </p>
      <figure className="mt-3 overflow-hidden rounded-xl border border-charcoal/10 bg-white/70">
        <div className="grid grid-cols-2 divide-x divide-charcoal/10">
          {sizes.map(({ id, sizeInches }) => {
            const dog = products.find((p) => p.id === "prod_dogs");
            const price = dog?.sizes?.find((size) => size.id === id)?.price;
            return (
              <div key={id} className="text-center">
                <div className="relative flex h-[clamp(120px,38vw,180px)] items-end justify-center bg-[#f4ecdf]">
                  <div
                    className="relative flex w-full justify-center border-t border-dashed border-gold-dark/45"
                    style={{ height: (sizeInches / 6) * 90 + "%" }}
                  >
                    <Image
                      src="/images/dikor-dog-cutout.webp"
                      alt={`${sizeInches}-inch dog miniature`}
                      width={547}
                      height={780}
                      sizes="130px"
                      className="h-full w-auto object-contain"
                    />
                  </div>
                </div>
                <div className="border-t border-charcoal/15 px-1 py-2">
                  <h3 className="font-display text-lg">{sizeInches} inches</h3>
                  <p className="text-xs text-charcoal-soft">
                    {(sizeInches * 2.54).toFixed(1)} cm
                    {!!price && <strong className="text-rosegold-dark"> · {inr(price)}</strong>}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        <figcaption className="border-t border-charcoal/10 px-3 py-2 text-xs leading-relaxed text-charcoal-soft">
          Shown to relative scale. Both sizes are 3D printed in PLA and hand-painted. Your pet’s name is
          included.
          <BaseNote src="/images/dikor-dog-cutout.webp" />
        </figcaption>
      </figure>
    </section>
  );
}
