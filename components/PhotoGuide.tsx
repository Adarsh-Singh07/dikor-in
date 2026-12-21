import Image from "next/image";
import { Sun } from "lucide-react";

const angles = [
  {
    file: "front",
    title: "Front view",
    hint: "At eye level, show both eyes and ears.",
    alt: "Golden retriever facing the camera at eye level",
  },
  {
    file: "left",
    title: "Left profile",
    hint: "Include the nose, paws and tail.",
    alt: "Full left side of a standing retriever, facing left",
  },
  {
    file: "right",
    title: "Right profile",
    hint: "Show the markings on the other side.",
    alt: "Full right side of the same dog, facing right",
  },
  {
    file: "tail",
    title: "Back & tail",
    hint: "Show the curve and tip of the tail.",
    alt: "Rear view showing the dog’s back, hind paws and full tail",
  },
];

export default function PhotoGuide() {
  return (
    <section id="photo-guide" className="guide-section">
      <h2 className="font-display text-2xl sm:text-3xl">Four photo angles</h2>
      <p className="mt-1 text-sm text-charcoal-soft">For dogs and cats, use these four views.</p>
      <ol className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {angles.map(({ file, title, hint, alt }, index) => (
          <li key={file} className="overflow-hidden rounded-xl border border-charcoal/10 bg-white/70">
            <Image
              src={`/images/guide/${file}.webp`}
              alt={alt}
              width={627}
              height={627}
              unoptimized
              className="aspect-square w-full bg-cream-dark object-contain"
            />
            <div className="p-2 sm:p-2.5">
              <h3 className="text-[13px] font-semibold sm:text-sm">
                <span className="mr-1.5 text-rosegold-dark">0{index + 1}</span>
                {title}
              </h3>
              <p className="mt-1 text-xs leading-[1.45] text-charcoal-soft sm:text-sm">{hint}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex items-start gap-2 text-[13px] leading-5 text-charcoal-soft">
        <Sun size={16} className="mt-0.5 shrink-0 text-gold-dark" aria-hidden />
        Use soft daylight without flash or filters. Add close-ups of a favourite collar, a white paw or any
        detail you want us to match.
      </p>
    </section>
  );
}
