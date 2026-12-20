export default function PhotoGuide() {
  const angles = [
    ["Front", "At eye level, with both eyes in focus."],
    ["Left", "Show the whole body and posture."],
    ["Right", "Include coat markings and collar."],
    ["Back", "Show the tail and back markings."],
  ];
  return (
    <section id="photo-guide" className="scroll-mt-20 space-y-3">
      <h2 className="font-display text-3xl">Photo guide</h2>
      <p className="text-sm">
        Use soft daylight. Select several photos together. We’ll ask on WhatsApp if we need more.
      </p>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {angles.map(([angle, hint], i) => (
          <li key={angle} className="rounded-xl border border-charcoal/10 bg-white p-3 text-sm">
            <strong className="text-rosegold-dark">
              {i + 1}. {angle}
            </strong>
            <p className="mt-1">{hint}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
