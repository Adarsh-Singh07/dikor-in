import Reviews from "@/components/Reviews";
import Link from "next/link";
export default function TestimonialsPage(){
  return <div className="pt-20 pb-16">
    <Reviews page/>
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/gallery" className="inline-block py-4 underline underline-offset-4">Explore the gallery</Link>
    </div>
  </div>
}
