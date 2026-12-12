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

export default function PhotoGuide() {
  return (
    <section className="mt-16 border-t border-charcoal/10 pt-12">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-rosegold-dark">
          4 Required Craft Angles
        </p>
        <h2 className="mt-2 font-display text-4xl text-charcoal md:text-5xl">
          Four angles that guarantee an exact likeness.
        </h2>
        <p className="mt-3 text-[#57534E]">
          Phone photos in soft daylight work best. Upload these 4 required angles below (plus optional close-ups for collars or paws) so our Jalandhar sculptors match every side.
        </p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {PHOTO_GUIDE.map((g) => (
          <div key={g.t} className="flex flex-col border border-charcoal/10 bg-white p-4">
            <div className="relative overflow-hidden border border-charcoal/10 bg-[#F3ECE1] p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={g.img}
                alt={g.alt}
                className="aspect-[4/3] w-full object-contain"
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
    </section>
  );
}
