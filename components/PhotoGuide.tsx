import Link from "next/link";
import { whatsappOrderLink } from "@/lib/catalog";

interface PhotoGuideProps {
  embedded?: boolean;
}

const PHOTO_GUIDE = [
  {
    img: "/images/pet-portrait.jpg",
    alt: "Eye-level front pet portrait photo guide",
    angle: "Main Photo",
    t: "1. Eye-Level Front",
    d: "Straight-on photo at eye level showing nose, eye expression, and facial markings. Also kept as your main order recognition photo.",
  },
  {
    img: "/images/dog-real.webp",
    alt: "Left side profile pet photo guide",
    angle: "Left Profile",
    t: "2. Left Side Profile",
    d: "Full body from the left side in daylight so sculptors capture ear set, chest curve, and leg posture.",
  },
  {
    img: "/images/dog-figurine.jpg",
    alt: "Right side profile pet photo guide",
    angle: "Right Profile",
    t: "3. Right Side Profile",
    d: "Full body from the right side to match coat patches, collar details, and side proportions accurately.",
  },
  {
    img: "/images/cat-figurine.jpg",
    alt: "Tail view pet photo guide",
    angle: "Tail Angle",
    t: "4. Tail View",
    d: "Rear angle showing tail curl, length, and back coat pattern so every side looks true to life in 360 degrees.",
  },
];

export default function PhotoGuide({ embedded = false }: PhotoGuideProps) {
  return (
    <section className={embedded ? "pt-2" : "mt-16 border-t border-charcoal/10 pt-12"}>
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-rosegold-dark">
          4 Required Craft Angles
        </p>
        <h2 className="mt-2 font-display text-4xl text-charcoal md:text-5xl">
          Four angles that guarantee an exact likeness.
        </h2>
        <p className="mt-3 text-[#57534E]">
          Phone photos in soft daylight work best. Share these 4 required angles (plus optional close-ups for collars or paws) so our Jalandhar sculptors match every side.
        </p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {PHOTO_GUIDE.map((g) => (
          <div key={g.t} className="flex flex-col rounded-sm border border-charcoal/10 bg-white p-4">
            <div className="relative overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={g.img}
                alt={g.alt}
                width={800}
                height={600}
                className="aspect-[4/3] w-full bg-[#F3ECE1] object-contain"
                loading="lazy"
              />
              <span className="absolute left-2.5 top-2.5 rounded-sm bg-charcoal/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cream">
                {g.angle}
              </span>
            </div>
            <h3 className="mt-4 font-display text-2xl text-charcoal">{g.t}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">{g.d}</p>
          </div>
        ))}
      </div>

      {/* Two photo submission routes: Signed-in online vs WhatsApp guest */}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="rounded-sm border border-charcoal/15 bg-white p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-dark">
            Signed-In Account Flow
          </p>
          <h3 className="mt-1.5 font-display text-xl text-charcoal">
            Upload directly online now or after ordering
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            Sign in with Google or email OTP to upload all 4 angle slots directly in the Order Builder, or place your order first and upload photos anytime inside your{" "}
            <Link
              href="/dashboard"
              className="font-semibold text-charcoal underline underline-offset-4 hover:text-rosegold-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Order Dashboard
            </Link>
            .
          </p>
        </div>

        <div className="rounded-sm border border-charcoal/15 bg-[#FAF7F2] p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-rosegold-dark">
            WhatsApp Guest Flow
          </p>
          <h3 className="mt-1.5 font-display text-xl text-charcoal">
            Skip login and send photos on WhatsApp
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            Prefer to order without signing in? Submit your details as a WhatsApp guest and share all 4 pet photos straight in our{" "}
            <a
              href={whatsappOrderLink("Hi DIKOR! I am ready to share my 4 pet angle photos for a custom miniature.")}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              WhatsApp Studio Chat
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
