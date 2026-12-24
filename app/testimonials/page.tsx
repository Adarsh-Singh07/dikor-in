import Reviews from "@/components/Reviews";
import Link from "next/link";
export default function TestimonialsPage(){
  return <div className="pt-20 pb-16">
    <Reviews page/>
    <div className="mx-auto max-w-5xl px-4 py-8">
      <p className="text-sm">Customer stories from @dikor_in and excerpts from Google Maps.</p>
      <Link href="/gallery" className="inline-block py-4 underline underline-offset-4">Explore the gallery</Link>
    </div>
  </div>
}
