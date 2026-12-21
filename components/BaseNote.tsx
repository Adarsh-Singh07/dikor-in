// Match the studio photos themselves so a caption never follows a category
// onto a replacement image or a customer's own pet references.
export default function BaseNote({ src, dark = false }: { src?: string; dark?: boolean }) {
  if (!src || !/\/(?:hero-dog|dikor-dog-cutout|couple|ganesha|kid)\.(?:webp|png)(?:[?#]|$)/i.test(src)) return null;
  return (
    <small className={`mt-1 block text-[11px] font-normal italic leading-4 tracking-normal ${dark ? "text-cream/75" : "text-charcoal-soft"}`}>
      <span aria-hidden className={dark ? "text-gold-light" : "text-gold-dark"}>*</span> Display base not included
    </small>
  );
}
