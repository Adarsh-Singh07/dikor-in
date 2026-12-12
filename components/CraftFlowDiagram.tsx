"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS } from "@/lib/catalog";

interface CraftStage {
  id: number;
  shortLabel: string;
  title: string;
  timing: string;
  summary: string;
  detail: string;
}

const STAGES: CraftStage[] = [
  {
    id: 1,
    shortLabel: "4 Craft Angles",
    title: "1. 4 Craft Angles",
    timing: "Day 0",
    summary: "Front, Left, Right & Tail",
    detail:
      "Upload 4 clear daylight phone photos showing facial markings, ear set, body posture, and tail curve.",
  },
  {
    id: 2,
    shortLabel: "75% Reserve",
    title: "2. 75% Reserve",
    timing: "Order Locked",
    summary: "5\" ₹2,600 · 6\" ₹3,300",
    detail:
      "Pay 75% advance to begin sculpting with free personalised name included. Display bases & gifting quote on WhatsApp.",
  },
  {
    id: 3,
    shortLabel: "Sculpt, Print & Paint",
    title: "3. Sculpt, PLA Print & Paint (8d)",
    timing: `${DISPATCH_DAYS} Days Studio`,
    summary: "Jalandhar Studio Craft",
    detail:
      "Digitally sculpted from your 4 photos, PLA 3D printed layer by layer, and hand-painted in layered acrylics.",
  },
  {
    id: 4,
    shortLabel: "360° Video Approval",
    title: "4. 360° Video Approval",
    timing: "Pre-Dispatch Check",
    summary: "Free Adjustments",
    detail:
      "Inspect a full 360-degree turntable video in your dashboard and request adjustments free before cushioned packing.",
  },
  {
    id: 5,
    shortLabel: "Doorstep Arrival",
    title: "5. Doorstep Arrival (11-17d)",
    timing: DELIVERY_WINDOW_TEXT,
    summary: "144001 to Your PIN",
    detail:
      "Clear the 25% balance after sign-off. Dispatched from Jalandhar (144001) in insured cushioned packaging across India.",
  },
];

function StageVectorDiagram({ stageIndex }: { stageIndex: number }) {
  switch (stageIndex) {
    case 0:
      return (
        <svg
          viewBox="0 0 420 220"
          className="h-auto w-full"
          role="img"
          aria-label="Four camera angle layout showing eye-level front, left profile, right profile, and tail view"
        >
          <rect x="8" y="8" width="404" height="204" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.14" />
          {[
            { x: 24, y: 22, label: "01 FRONT", sub: "Eye level" },
            { x: 218, y: 22, label: "02 LEFT", sub: "Ear & chest" },
            { x: 24, y: 118, label: "03 RIGHT", sub: "Coat pattern" },
            { x: 218, y: 118, label: "04 TAIL", sub: "Rear curve" },
          ].map((box, idx) => (
            <g key={box.label}>
              <rect
                x={box.x}
                y={box.y}
                width="178"
                height="80"
                rx="3"
                fill="#FFFFFF"
                stroke="#2A2320"
                strokeOpacity="0.2"
              />
              {/* Corner viewfinder ticks */}
              <path
                d={`M ${box.x + 8} ${box.y + 18} V ${box.y + 8} H ${box.x + 18} M ${box.x + 160} ${box.y + 8} H ${box.x + 170} V ${box.y + 18}`}
                fill="none"
                stroke="#9E7B34"
                strokeWidth="1.6"
              />
              <text
                x={box.x + 14}
                y={box.y + 28}
                fill="#2A2320"
                fontSize="10"
                fontWeight="700"
                letterSpacing="1.2"
              >
                {box.label}
              </text>
              <text x={box.x + 14} y={box.y + 44} fill="#57534E" fontSize="10">
                {box.sub}
              </text>
              {/* Minimalist orientation glyph */}
              {idx === 0 && (
                <g transform={`translate(${box.x + 132}, ${box.y + 42})`}>
                  <circle cx="0" cy="0" r="14" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.5" />
                  <path d="M-9 -9 L-14 -19 L-3 -13 M9 -9 L14 -19 L3 -13" fill="none" stroke="#2A2320" strokeWidth="1.5" />
                  <circle cx="-5" cy="-2" r="1.7" fill="#2A2320" />
                  <circle cx="5" cy="-2" r="1.7" fill="#2A2320" />
                  <polygon points="-3,4 3,4 0,8" fill="#B76E79" />
                </g>
              )}
              {idx === 1 && (
                <g transform={`translate(${box.x + 132}, ${box.y + 44})`}>
                  <path
                    d="M-20 12 L-16 -6 L-24 -14 L-12 -14 L-6 -4 L12 -4 L18 12"
                    fill="#F3ECE1"
                    stroke="#2A2320"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path d="M-24 2 L-30 2" stroke="#9E7B34" strokeWidth="1.6" strokeLinecap="round" />
                </g>
              )}
              {idx === 2 && (
                <g transform={`translate(${box.x + 132}, ${box.y + 44})`}>
                  <path
                    d="M20 12 L16 -6 L24 -14 L12 -14 L6 -4 L-12 -4 L-18 12"
                    fill="#F3ECE1"
                    stroke="#2A2320"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path d="M24 2 L30 2" stroke="#9E7B34" strokeWidth="1.6" strokeLinecap="round" />
                </g>
              )}
              {idx === 3 && (
                <g transform={`translate(${box.x + 132}, ${box.y + 44})`}>
                  <ellipse cx="0" cy="4" rx="13" ry="11" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.5" />
                  <path d="M0 -3 C10 -12, 16 -20, 8 -23" fill="none" stroke="#B76E79" strokeWidth="2.4" strokeLinecap="round" />
                </g>
              )}
            </g>
          ))}
        </svg>
      );

    case 1:
      return (
        <svg
          viewBox="0 0 420 220"
          className="h-auto w-full"
          role="img"
          aria-label="75 percent advance to start sculpting and 25 percent balance after 360 degree video approval"
        >
          <rect x="8" y="8" width="404" height="204" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.14" />
          <text x="28" y="42" fill="#2A2320" fontSize="12" fontWeight="700" letterSpacing="1.4">
            SPLIT PAYMENT MILESTONE
          </text>
          {/* 75 / 25 Bar */}
          <rect x="28" y="60" width="273" height="44" rx="3" fill="#2A2320" />
          <rect x="305" y="60" width="87" height="44" rx="3" fill="#934F5B" />
          <text x="42" y="87" fill="#FAF5EC" fontSize="13" fontWeight="700">
            75% ADVANCE · STARTS SCULPT
          </text>
          <text x="348" y="87" textAnchor="middle" fill="#FAF5EC" fontSize="12" fontWeight="700">
            25%
          </text>

          {/* Scale Cards */}
          <rect x="28" y="124" width="174" height="68" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.18" />
          <text x="42" y="147" fill="#57534E" fontSize="10" fontWeight="700" letterSpacing="1">
            5-INCH KEEPSAKE
          </text>
          <text x="42" y="172" fill="#2A2320" fontSize="18" fontWeight="700">
            ₹2,600
          </text>
          <text x="118" y="172" fill="#7C6510" fontSize="11" fontWeight="600">
            ₹1,950 + ₹650
          </text>

          <rect x="218" y="124" width="174" height="68" rx="3" fill="#FFFFFF" stroke="#9E7B34" strokeWidth="1.5" />
          <text x="232" y="147" fill="#57534E" fontSize="10" fontWeight="700" letterSpacing="1">
            6-INCH COLLECTOR
          </text>
          <text x="232" y="172" fill="#2A2320" fontSize="18" fontWeight="700">
            ₹3,300
          </text>
          <text x="308" y="172" fill="#7C6510" fontSize="11" fontWeight="600">
            ₹2,475 + ₹825
          </text>
        </svg>
      );

    case 2:
      return (
        <svg
          viewBox="0 0 420 220"
          className="h-auto w-full"
          role="img"
          aria-label="PLA 3D print nozzle depositing stepped layers alongside hand painting brush over 8 studio days"
        >
          <rect x="8" y="8" width="404" height="204" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.14" />
          {/* Gantry Rail */}
          <line x1="36" y1="42" x2="220" y2="42" stroke="#2A2320" strokeWidth="2.5" />
          <rect x="108" y="34" width="38" height="22" rx="2" fill="#2A2320" />
          <polygon points="120,56 134,56 127,72" fill="#9E7B34" />
          <line x1="127" y1="72" x2="127" y2="86" stroke="#B76E79" strokeWidth="2" strokeDasharray="3 2" />

          {/* Stepped PLA Layers */}
          {[0, 1, 2, 3, 4, 5, 6].map((row) => {
            const w = 88 - Math.abs(row - 3) * 8;
            const x = 127 - w / 2;
            const y = 92 + row * 12;
            return (
              <rect
                key={row}
                x={x}
                y={y}
                width={w}
                height="8"
                rx="2"
                fill={row < 3 ? "#E9CE7A" : "#2A2320"}
                fillOpacity={row < 3 ? 0.85 : 0.88}
              />
            );
          })}
          <line x1="60" y1="180" x2="196" y2="180" stroke="#2A2320" strokeWidth="2" />

          {/* Hand Paint Brush & Palette */}
          <rect x="242" y="36" width="146" height="148" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.16" />
          <text x="256" y="60" fill="#2A2320" fontSize="11" fontWeight="700" letterSpacing="1.2">
            STUDIO FINISH
          </text>
          <path d="M262 110 L338 78" stroke="#2A2320" strokeWidth="4" strokeLinecap="round" />
          <path d="M254 114 C248 118, 252 126, 260 120 Z" fill="#B76E79" />
          <circle cx="272" cy="144" r="10" fill="#2A2320" />
          <circle cx="300" cy="144" r="10" fill="#9E7B34" />
          <circle cx="328" cy="144" r="10" fill="#B76E79" />
          <text x="256" y="172" fill="#57534E" fontSize="10" fontWeight="600">
            8 days sculpt &amp; acrylic coat
          </text>
        </svg>
      );

    case 3:
      return (
        <svg
          viewBox="0 0 420 220"
          className="h-auto w-full"
          role="img"
          aria-label="360 degree orbital turntable check with video proof sign-off before packing"
        >
          <rect x="8" y="8" width="404" height="204" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.14" />
          {/* Orbital 360 ring */}
          <ellipse
            cx="155"
            cy="142"
            rx="102"
            ry="28"
            fill="none"
            stroke="#9E7B34"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <polygon points="248,132 260,141 245,147" fill="#9E7B34" />

          {/* Figurine silhouette on turntable */}
          <path
            d="M135 138 L135 100 C135 84, 146 72, 155 72 C164 72, 175 84, 175 100 L175 138 Z"
            fill="#2A2320"
          />
          <circle cx="155" cy="64" r="17" fill="#2A2320" />
          <polygon points="141,54 136,36 150,48" fill="#2A2320" />
          <polygon points="169,54 174,36 160,48" fill="#2A2320" />

          {/* Video Approval Frame */}
          <rect x="274" y="42" width="118" height="136" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.2" />
          <circle cx="333" cy="88" r="20" fill="#934F5B" />
          <polygon points="328,79 343,88 328,97" fill="#FAF5EC" />
          <text x="333" y="130" textAnchor="middle" fill="#2A2320" fontSize="11" fontWeight="700">
            360° PROOF
          </text>
          <text x="333" y="148" textAnchor="middle" fill="#57534E" fontSize="10">
            Approve or tweak
          </text>
          <text x="333" y="162" textAnchor="middle" fill="#7C6510" fontSize="10" fontWeight="700">
            Free edits included
          </text>
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 420 220"
          className="h-auto w-full"
          role="img"
          aria-label="Route from Jalandhar 144001 studio to your PIN code in 11 to 17 days"
        >
          <rect x="8" y="8" width="404" height="204" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.14" />
          {/* Curved courier route */}
          <path
            d="M 68 136 Q 210 38 350 116"
            fill="none"
            stroke="#9E7B34"
            strokeWidth="2.5"
            strokeDasharray="6 5"
          />

          {/* Origin: Jalandhar 144001 */}
          <circle cx="68" cy="136" r="10" fill="#2A2320" />
          <circle cx="68" cy="136" r="4" fill="#E9CE7A" />
          <text x="68" y="164" textAnchor="middle" fill="#2A2320" fontSize="11" fontWeight="700">
            JALANDHAR
          </text>
          <text x="68" y="179" textAnchor="middle" fill="#57534E" fontSize="10">
            PIN 144001
          </text>

          {/* Mid cushioned parcel */}
          <rect x="176" y="66" width="68" height="44" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeWidth="1.5" />
          <line x1="176" y1="84" x2="244" y2="84" stroke="#B76E79" strokeWidth="2" />
          <text x="210" y="102" textAnchor="middle" fill="#2A2320" fontSize="9.5" fontWeight="700">
            INSURED BOX
          </text>

          {/* Destination: PIN */}
          <circle cx="350" cy="116" r="12" fill="#934F5B" />
          <circle cx="350" cy="116" r="4.5" fill="#FAF5EC" />
          <text x="350" y="148" textAnchor="middle" fill="#2A2320" fontSize="11" fontWeight="700">
            YOUR PIN
          </text>
          <text x="350" y="164" textAnchor="middle" fill="#7C6510" fontSize="10" fontWeight="700">
            {DELIVERY_WINDOW_TEXT}
          </text>
        </svg>
      );
  }
}

export default function CraftFlowDiagram() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setPrefersReducedMotion(mq.matches);
      if (mq.matches) {
        setIsPlaying(false);
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isPlaying || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STAGES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [isPlaying, prefersReducedMotion]);

  const currentStage = STAGES[activeIndex];
  const nodePositions = [100, 300, 500, 700, 900];
  const progressX = nodePositions[activeIndex];

  const handleToggleMotion = () => {
    if (prefersReducedMotion) {
      setIsPlaying(false);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  return (
    <section
      aria-label="Interactive five-stage crafting pipeline"
      className="border border-charcoal/15 bg-white p-5 sm:p-7 md:p-8"
    >
      {/* Pipeline header + Play/Pause motion control */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-charcoal/10 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rosegold-dark">
            5-Stage Studio Pipeline
          </p>
          <h2 className="mt-1 font-display text-2xl text-charcoal sm:text-3xl">
            Step through every craft milestone
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMotion}
            aria-pressed={isPlaying}
            disabled={prefersReducedMotion}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-charcoal transition-colors hover:border-charcoal hover:bg-cream-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPlaying && !prefersReducedMotion ? (
              <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <rect x="3" y="2" width="3.5" height="12" />
                <rect x="9.5" y="2" width="3.5" height="12" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <polygon points="3,2 14,8 3,14" />
              </svg>
            )}
            <span>
              {prefersReducedMotion
                ? "Reduced motion"
                : isPlaying
                  ? "Pause flow"
                  : "Play flow"}
            </span>
          </button>
        </div>
      </div>

      {/* Connected SVG Track (Mobile compact horizontal rail) */}
      <div className="mt-5 md:hidden">
        <svg
          viewBox="0 0 320 32"
          className="h-8 w-full overflow-visible"
          aria-hidden="true"
        >
          <line
            x1="32"
            y1="16"
            x2="288"
            y2="16"
            stroke="#2A2320"
            strokeOpacity="0.16"
            strokeWidth="2"
          />
          <line
            x1="32"
            y1="16"
            x2={[32, 96, 160, 224, 288][activeIndex]}
            y2="16"
            stroke="#9E7B34"
            strokeWidth="3"
            className="transition-all duration-500"
          />
          {isPlaying && !prefersReducedMotion && (
            <circle r="3.5" cy="16" fill="#934F5B">
              <animate
                attributeName="cx"
                values="32;96;160;224;288"
                dur="21s"
                repeatCount="indefinite"
              />
            </circle>
          )}
          {[32, 96, 160, 224, 288].map((cx, idx) => {
            const passed = idx <= activeIndex;
            const current = idx === activeIndex;
            return (
              <g key={cx}>
                <circle
                  cx={cx}
                  cy="16"
                  r={current ? 10 : 7.5}
                  fill={passed ? "#2A2320" : "#FAF7F2"}
                  stroke={current ? "#934F5B" : passed ? "#2A2320" : "#57534E"}
                  strokeWidth={current ? 2.5 : 1.75}
                />
                <text
                  x={cx}
                  y="19.5"
                  textAnchor="middle"
                  fill={passed ? "#FAF5EC" : "#2A2320"}
                  fontSize="9"
                  fontWeight="700"
                >
                  {idx + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Connected SVG Track (Desktop horizontal) */}
      <div className="mt-6 hidden md:block">
        <svg
          viewBox="0 0 1000 44"
          className="h-11 w-full overflow-visible"
          aria-hidden="true"
        >
          {/* Base rail */}
          <line
            x1="100"
            y1="22"
            x2="900"
            y2="22"
            stroke="#2A2320"
            strokeOpacity="0.16"
            strokeWidth="2"
          />
          {/* Active progress line */}
          <line
            x1="100"
            y1="22"
            x2={progressX}
            y2="22"
            stroke="#9E7B34"
            strokeWidth="3"
            className="transition-all duration-500"
          />
          {/* Animated traveling progress indicator along the pipeline */}
          {isPlaying && !prefersReducedMotion && (
            <circle r="4" cy="22" fill="#934F5B">
              <animate
                attributeName="cx"
                values="100;300;500;700;900"
                dur="21s"
                repeatCount="indefinite"
              />
            </circle>
          )}
          {/* Station nodes */}
          {nodePositions.map((cx, idx) => {
            const passed = idx <= activeIndex;
            const current = idx === activeIndex;
            return (
              <g key={cx}>
                <circle
                  cx={cx}
                  cy="22"
                  r={current ? 11 : 8}
                  fill={passed ? "#2A2320" : "#FAF7F2"}
                  stroke={current ? "#934F5B" : passed ? "#2A2320" : "#57534E"}
                  strokeWidth={current ? 3 : 2}
                  className="transition-all duration-300"
                />
                <text
                  x={cx}
                  y="26"
                  textAnchor="middle"
                  fill={passed ? "#FAF5EC" : "#2A2320"}
                  fontSize="10"
                  fontWeight="700"
                >
                  {idx + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 5 Stage Interactive Step Buttons (responsive grid with mobile connected vertical rail) */}
      <div className="mt-4 grid gap-2.5 md:mt-2 md:grid-cols-5 md:gap-3">
        {STAGES.map((stage, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setIsPlaying(false);
              }}
              aria-pressed={isActive}
              className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-sm border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 md:flex-col md:items-start md:justify-between md:gap-1.5 md:p-3.5 ${
                isActive
                  ? "border-charcoal bg-charcoal text-cream"
                  : "border-charcoal/15 bg-[#FAF7F2] text-charcoal hover:border-charcoal/40 hover:bg-cream-dark/50"
              }`}
            >
              <span className="flex items-center gap-2 md:w-full md:justify-between">
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-xs font-bold md:hidden ${
                    isActive ? "bg-gold-light text-charcoal" : "bg-charcoal text-cream"
                  }`}
                >
                  {stage.id}
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                    isActive ? "text-gold-light" : "text-rosegold-dark"
                  }`}
                >
                  {stage.timing}
                </span>
              </span>
              <span className="text-sm font-semibold leading-snug">{stage.title}</span>
            </button>
          );
        })}
      </div>

      {/* Active Stage Vector Diagram + Copy */}
      <div className="mt-6 grid items-center gap-6 border-t border-charcoal/10 pt-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-6">
          <StageVectorDiagram stageIndex={activeIndex} />
        </div>

        <div className="lg:col-span-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-dark">
            Stage {currentStage.id} of {STAGES.length} · {currentStage.summary}
          </p>
          <h3 className="mt-2 font-display text-2xl text-charcoal sm:text-3xl">
            {currentStage.title}
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
            {currentStage.detail}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setActiveIndex((prev) => (prev - 1 + STAGES.length) % STAGES.length);
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setActiveIndex((prev) => (prev + 1) % STAGES.length);
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Next stage
            </button>
            <Link
              href="/order"
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-charcoal px-6 py-2 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Start Your Order
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
