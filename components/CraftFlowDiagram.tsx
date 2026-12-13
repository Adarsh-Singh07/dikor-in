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
    shortLabel: "4 Photo Angles",
    title: "1. 4 Photo Angles",
    timing: "Day 0",
    summary: "Front, Left, Right & Tail",
    detail:
      "Share 4 soft-daylight phone photos showing facial expression, left and right coat patterns, and tail curl. Signed-in buyers upload online; WhatsApp guests share photos in chat.",
  },
  {
    id: 2,
    shortLabel: "Product & Size",
    title: "2. Pick Product & Size",
    timing: "Order Setup",
    summary: '5" ₹2,600 · 6" ₹3,300',
    detail:
      "Choose a 5-inch (₹2,600) or 6-inch (₹3,300) dog or cat miniature with a free personalised name included, or request custom gifting and standalone display bases on WhatsApp (* Base sold separately).",
  },
  {
    id: 3,
    shortLabel: "Sculpt, Print & Paint",
    title: "3. Sculpt, Print & Paint · 8 Days",
    timing: `${DISPATCH_DAYS} Days Studio`,
    summary: "3D Sculpt -> PLA Print -> Hand-Paint",
    detail:
      "Days 1-3 digital 3D sculpting from your 4 angle photos, Days 4-5 layered PLA 3D printing, and Days 6-8 hand-painted acrylic coat and protective matte seal in Jalandhar.",
  },
  {
    id: 4,
    shortLabel: "360° Video Approval",
    title: "4. 360° Video Approval",
    timing: "Pre-Dispatch Proof",
    summary: "Approve or Free Tweak",
    detail:
      "Inspect a full 360-degree turntable proof video before packing. Approve the finish to move to dispatch, or trigger a free studio tweak loop until every marking feels right.",
  },
  {
    id: 5,
    shortLabel: "Insured Courier",
    title: "5. Insured Courier · 11-17 Days",
    timing: DELIVERY_WINDOW_TEXT,
    summary: "144001 -> Your PIN Code",
    detail:
      "Dispatched from Jalandhar (144001) via BlueDart or insured parcel in cushioned protective packaging, arriving safely at your PIN code within 11-17 days total.",
  },
];

function StageVectorDiagram({ stageIndex }: { stageIndex: number }) {
  switch (stageIndex) {
    case 0:
      return (
        <svg
          viewBox="0 0 500 280"
          className="h-auto w-full"
          role="img"
          aria-label="Four required photo angle camera frames: Front face, Left Side profile, Right Side coat patches, and Tail View curl with soft daylight badge"
        >
          <rect x="6" y="6" width="488" height="268" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.16" />

          {/* Header & Soft Daylight lighting badge */}
          <text x="20" y="30" fill="#1C1917" fontSize="10.5" fontWeight="700" letterSpacing="1.4">
            4 REQUIRED CAMERA FRAMES
          </text>
          <rect x="292" y="14" width="188" height="24" rx="3" fill="#2A2320" />
          <circle cx="308" cy="26" r="5" fill="#E9CE7A" />
          <line x1="308" y1="18" x2="308" y2="20" stroke="#E9CE7A" strokeWidth="1.4" />
          <line x1="308" y1="32" x2="308" y2="34" stroke="#E9CE7A" strokeWidth="1.4" />
          <line x1="300" y1="26" x2="302" y2="26" stroke="#E9CE7A" strokeWidth="1.4" />
          <line x1="314" y1="26" x2="316" y2="26" stroke="#E9CE7A" strokeWidth="1.4" />
          <text x="321" y="29.5" fill="#FAF5EC" fontSize="9.5" fontWeight="700" letterSpacing="0.8">
            SOFT DAYLIGHT · EYE LEVEL
          </text>

          {/* Frame 1: Front (face) */}
          <g transform="translate(20, 48)">
            <rect width="222" height="102" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.22" />
            <path d="M10 20 V10 H20 M202 10 H212 V20 M10 82 V92 H20 M202 92 H212 V82" fill="none" stroke="#9E7B34" strokeWidth="1.8" />
            <text x="20" y="28" fill="#1C1917" fontSize="10.5" fontWeight="700">
              1. Front (face)
            </text>
            <text x="20" y="44" fill="#57534E" fontSize="9.5">
              Eyes, nose &amp; ear symmetry
            </text>
            <rect x="20" y="56" width="84" height="18" rx="2" fill="#F3ECE1" />
            <text x="26" y="68" fill="#7C6510" fontSize="8.5" fontWeight="700">
              MAIN PHOTO
            </text>
            {/* Front pet face graphic */}
            <g transform="translate(166, 52)">
              <line x1="-28" y1="-2" x2="28" y2="-2" stroke="#9E7B34" strokeWidth="1" strokeDasharray="3 2" />
              <path d="M-16 -10 L-23 -27 L-5 -16 M16 -10 L23 -27 L5 -16" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="0" cy="2" r="19" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.6" />
              <circle cx="-6.5" cy="-2" r="2.2" fill="#2A2320" />
              <circle cx="6.5" cy="-2" r="2.2" fill="#2A2320" />
              <polygon points="-4,5 4,5 0,10" fill="#934F5B" />
              <path d="M-4 12 Q0 16 4 12" fill="none" stroke="#2A2320" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>

          {/* Frame 2: Left Side (profile) */}
          <g transform="translate(258, 48)">
            <rect width="222" height="102" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.22" />
            <path d="M10 20 V10 H20 M202 10 H212 V20 M10 82 V92 H20 M202 92 H212 V82" fill="none" stroke="#9E7B34" strokeWidth="1.8" />
            <text x="20" y="28" fill="#1C1917" fontSize="10.5" fontWeight="700">
              2. Left Side (profile)
            </text>
            <text x="20" y="44" fill="#57534E" fontSize="9.5">
              Ear set, snout &amp; stance
            </text>
            <text x="20" y="64" fill="#934F5B" fontSize="8.5" fontWeight="700">
              FULL BODY SIDE
            </text>
            {/* Left-facing dog profile silhouette */}
            <g transform="translate(164, 58)">
              <path
                d="M-32 -8 L-24 -14 L-22 -27 L-13 -19 L-7 -10 L18 -10 L28 -18 L24 -5 L24 22 L17 22 L17 6 L-12 6 L-12 22 L-19 22 L-21 4 L-32 0 Z"
                fill="#F3ECE1"
                stroke="#2A2320"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="-21" cy="-12" r="1.6" fill="#2A2320" />
              <path d="M-35 -5 L-43 -5" stroke="#9E7B34" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>

          {/* Frame 3: Right Side (coat patches) */}
          <g transform="translate(20, 160)">
            <rect width="222" height="102" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.22" />
            <path d="M10 20 V10 H20 M202 10 H212 V20 M10 82 V92 H20 M202 92 H212 V82" fill="none" stroke="#9E7B34" strokeWidth="1.8" />
            <text x="20" y="28" fill="#1C1917" fontSize="10.5" fontWeight="700">
              3. Right Side (coat patches)
            </text>
            <text x="20" y="44" fill="#57534E" fontSize="9.5">
              Markings &amp; collar detail
            </text>
            <text x="20" y="64" fill="#934F5B" fontSize="8.5" fontWeight="700">
              OPPOSITE SIDE
            </text>
            {/* Right-facing pet silhouette with distinct coat patch */}
            <g transform="translate(164, 58)">
              <path
                d="M32 -8 L24 -14 L22 -27 L13 -19 L7 -10 L-18 -10 L-28 -18 L-24 -5 L-24 22 L-17 22 L-17 6 L12 6 L12 22 L19 22 L21 4 L32 0 Z"
                fill="#F3ECE1"
                stroke="#2A2320"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <ellipse cx="-2" cy="-2" rx="9" ry="6" fill="#9E7B34" fillOpacity="0.55" />
              <line x1="12" y1="-10" x2="18" y2="-2" stroke="#B76E79" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="21" cy="-12" r="1.6" fill="#2A2320" />
            </g>
          </g>

          {/* Frame 4: Tail View (curl) */}
          <g transform="translate(258, 160)">
            <rect width="222" height="102" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.22" />
            <path d="M10 20 V10 H20 M202 10 H212 V20 M10 82 V92 H20 M202 92 H212 V82" fill="none" stroke="#9E7B34" strokeWidth="1.8" />
            <text x="20" y="28" fill="#1C1917" fontSize="10.5" fontWeight="700">
              4. Tail View (curl)
            </text>
            <text x="20" y="44" fill="#57534E" fontSize="9.5">
              Tail shape &amp; back coat
            </text>
            <text x="20" y="64" fill="#7C6510" fontSize="8.5" fontWeight="700">
              REAR 360° ACCURACY
            </text>
            {/* Rear pet silhouette + tail curl */}
            <g transform="translate(166, 58)">
              <ellipse cx="0" cy="4" rx="16" ry="14" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.6" />
              <rect x="-12" y="14" width="6" height="12" rx="2" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.4" />
              <rect x="6" y="14" width="6" height="12" rx="2" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.4" />
              <path d="M0 -3 C12 -16, 22 -27, 8 -30 C-1 -31, 0 -20, 6 -19" fill="none" stroke="#934F5B" strokeWidth="3" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    case 1:
      return (
        <svg
          viewBox="0 0 500 280"
          className="h-auto w-full"
          role="img"
          aria-label="Side-by-side 5 inch keepsake and 6 inch collector height ruler with free name tag silhouette and custom gifting box; display base sold separately"
        >
          <rect x="6" y="6" width="488" height="268" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.16" />

          {/* Left panel: 5" vs 6" height ruler comparator */}
          <rect x="18" y="18" width="268" height="244" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.15" />
          <text x="32" y="39" fill="#1C1917" fontSize="10.5" fontWeight="700" letterSpacing="1.2">
            SIDE-BY-SIDE HEIGHT RULER
          </text>

          {/* Vertical ruler 0" to 6" */}
          <line x1="48" y1="60" x2="48" y2="210" stroke="#9E7B34" strokeWidth="2.5" />
          {[0, 1, 2, 3, 4, 5, 6].map((inch) => {
            const y = 210 - inch * 24;
            return (
              <g key={inch}>
                <line x1="42" y1={y} x2="54" y2={y} stroke="#2A2320" strokeWidth={inch >= 5 ? "1.8" : "1.2"} />
                <text x="36" y={y + 3} textAnchor="end" fill="#57534E" fontSize="8.5" fontWeight="700">
                  {inch}&quot;
                </text>
              </g>
            );
          })}

          {/* Horizontal dashed ruler guides for 5" and 6" */}
          <line x1="54" y1="90" x2="178" y2="90" stroke="#9E7B34" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1="54" y1="66" x2="262" y2="66" stroke="#934F5B" strokeWidth="1.2" strokeDasharray="4 3" />

          {/* Baseline shelf */}
          <line x1="48" y1="210" x2="270" y2="210" stroke="#2A2320" strokeWidth="2" />

          {/* 5" Keepsake silhouette (height 120px: y=90..210) */}
          <g transform="translate(116, 210)">
            <path
              d="M-22 0 L-22 -44 C-22 -64, -14 -78, 0 -78 C14 -78, 22 -64, 22 -44 L22 0 Z"
              fill="#F3ECE1"
              stroke="#2A2320"
              strokeWidth="1.6"
            />
            <circle cx="0" cy="-94" r="18" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.6" />
            <polygon points="-14,-104 -18,-120 -5,-110" fill="#2A2320" />
            <polygon points="14,-104 18,-120 5,-110" fill="#2A2320" />
            <text x="0" y="-42" textAnchor="middle" fill="#1C1917" fontSize="13" fontWeight="700">
              5&quot;
            </text>
            <text x="0" y="-26" textAnchor="middle" fill="#7C6510" fontSize="9.5" fontWeight="700">
              ₹2,600
            </text>
          </g>

          {/* 6" Collector silhouette (height 144px: y=66..210) */}
          <g transform="translate(214, 210)">
            <path
              d="M-26 0 L-26 -54 C-26 -78, -16 -96, 0 -96 C16 -96, 26 -78, 26 -54 L26 0 Z"
              fill="#2A2320"
            />
            <circle cx="0" cy="-114" r="21" fill="#2A2320" />
            <polygon points="-16,-126 -22,-144 -6,-133" fill="#2A2320" />
            <polygon points="16,-126 22,-144 6,-133" fill="#2A2320" />
            <text x="0" y="-52" textAnchor="middle" fill="#FAF5EC" fontSize="14" fontWeight="700">
              6&quot;
            </text>
            <text x="0" y="-34" textAnchor="middle" fill="#E9CE7A" fontSize="10" fontWeight="700">
              ₹3,300
            </text>
          </g>

          {/* Base sold separately notice */}
          <rect x="74" y="218" width="196" height="32" rx="2" fill="#FAF7F2" stroke="#9E7B34" strokeDasharray="4 3" />
          <text x="172" y="232" textAnchor="middle" fill="#1C1917" fontSize="9" fontWeight="700">
            * Base sold separately under Gifting
          </text>
          <text x="172" y="244" textAnchor="middle" fill="#57534E" fontSize="8.5">
            5&quot; Keepsake vs 6&quot; Collector (+20% height)
          </text>

          {/* Right panel top: Free name tag silhouette */}
          <rect x="298" y="18" width="184" height="114" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.15" />
          <text x="312" y="39" fill="#7C6510" fontSize="9.5" fontWeight="700" letterSpacing="1">
            FREE NAME INCLUDED
          </text>
          <g transform="translate(316, 54)">
            <path d="M0 16 L18 0 H136 C141 0 146 5 146 10 V38 C146 43 141 48 136 48 H18 L0 32 Z" fill="#F3ECE1" stroke="#9E7B34" strokeWidth="1.8" />
            <circle cx="18" cy="24" r="4.5" fill="#FFFFFF" stroke="#2A2320" strokeWidth="1.4" />
            <text x="82" y="29" textAnchor="middle" fill="#1C1917" fontSize="13" fontWeight="700" letterSpacing="2">
              SIMBA
            </text>
          </g>
          <text x="312" y="119" fill="#57534E" fontSize="9">
            Custom pet name carved at ₹0 extra
          </text>

          {/* Right panel bottom: Custom gifting box */}
          <rect x="298" y="144" width="184" height="118" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.15" />
          <text x="312" y="165" fill="#934F5B" fontSize="9.5" fontWeight="700" letterSpacing="1">
            CUSTOM GIFTING BOX
          </text>
          <g transform="translate(322, 176)">
            <rect x="0" y="16" width="64" height="44" rx="2" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.5" />
            <rect x="-4" y="8" width="72" height="12" rx="2" fill="#2A2320" />
            <rect x="28" y="8" width="8" height="52" fill="#B76E79" />
            <path d="M32 8 C22 -2, 16 6, 28 8 M32 8 C42 -2, 48 6, 36 8" fill="none" stroke="#934F5B" strokeWidth="1.8" />
          </g>
          <text x="400" y="198" fill="#1C1917" fontSize="9.5" fontWeight="700">
            Gifting &amp;
          </text>
          <text x="400" y="212" fill="#1C1917" fontSize="9.5" fontWeight="700">
            Display Base
          </text>
          <text x="400" y="228" fill="#57534E" fontSize="8.5">
            WhatsApp quote
          </text>
          <text x="312" y="250" fill="#57534E" fontSize="8.5">
            Quoted directly for custom orders
          </text>
        </svg>
      );

    case 2:
      return (
        <svg
          viewBox="0 0 500 280"
          className="h-auto w-full"
          role="img"
          aria-label="Three-phase 8 day studio workbench timeline: Days 1 to 3 3D Sculpt, Days 4 to 5 PLA Layer Print nozzle, and Days 6 to 8 Hand-Paint and Seal"
        >
          <rect x="6" y="6" width="488" height="268" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.16" />

          <text x="20" y="30" fill="#1C1917" fontSize="10.5" fontWeight="700" letterSpacing="1.3">
            3-PHASE STUDIO WORKBENCH (8 DAYS)
          </text>
          <text x="480" y="30" textAnchor="end" fill="#7C6510" fontSize="9.5" fontWeight="700">
            JALANDHAR STUDIO
          </text>

          {/* Phase 1: Days 1-3 Sculpt */}
          <g transform="translate(18, 46)">
            <rect width="142" height="170" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.2" />
            <rect x="12" y="12" width="66" height="20" rx="2" fill="#F3ECE1" />
            <text x="45" y="25.5" textAnchor="middle" fill="#1C1917" fontSize="9" fontWeight="700">
              DAYS 1-3
            </text>
            <text x="12" y="50" fill="#1C1917" fontSize="12" fontWeight="700">
              3D Sculpt
            </text>
            {/* Wireframe contour pet head + sculpting stylus */}
            <g transform="translate(68, 102)">
              <circle cx="0" cy="0" r="26" fill="#FAF7F2" stroke="#2A2320" strokeWidth="1.5" />
              <ellipse cx="0" cy="0" rx="13" ry="26" fill="none" stroke="#9E7B34" strokeWidth="1.1" strokeDasharray="3 2" />
              <ellipse cx="0" cy="0" rx="26" ry="11" fill="none" stroke="#9E7B34" strokeWidth="1.1" strokeDasharray="3 2" />
              <path d="M-16 -18 L-24 -32 L-6 -24 M16 -18 L24 -32 L6 -24" fill="none" stroke="#2A2320" strokeWidth="1.5" />
              <line x1="18" y1="-26" x2="42" y2="-40" stroke="#934F5B" strokeWidth="3" strokeLinecap="round" />
              <polygon points="14,-24 21,-29 19,-22" fill="#2A2320" />
            </g>
            <text x="12" y="148" fill="#57534E" fontSize="9">
              Digital likeness sculpted
            </text>
            <text x="12" y="160" fill="#57534E" fontSize="9">
              from your 4 photo angles
            </text>
          </g>

          {/* Connector 1 -> 2 */}
          <path d="M162 130 H176" stroke="#9E7B34" strokeWidth="2.2" />
          <polygon points="174,126 181,130 174,134" fill="#9E7B34" />

          {/* Phase 2: Days 4-5 PLA Layer Print */}
          <g transform="translate(179, 46)">
            <rect width="142" height="170" rx="3" fill="#FFFFFF" stroke="#9E7B34" strokeWidth="1.6" />
            <rect x="12" y="12" width="66" height="20" rx="2" fill="#2A2320" />
            <text x="45" y="25.5" textAnchor="middle" fill="#E9CE7A" fontSize="9" fontWeight="700">
              DAYS 4-5
            </text>
            <text x="12" y="50" fill="#1C1917" fontSize="12" fontWeight="700">
              PLA Layer Print
            </text>
            {/* Gantry + Nozzle + Stepped PLA Layers */}
            <line x1="20" y1="68" x2="122" y2="68" stroke="#2A2320" strokeWidth="2" />
            <rect x="59" y="61" width="24" height="13" rx="1.5" fill="#2A2320" />
            <polygon points="66,74 76,74 71,84" fill="#9E7B34" />
            <line x1="71" y1="84" x2="71" y2="92" stroke="#B76E79" strokeWidth="1.8" strokeDasharray="2 2" />
            {[0, 1, 2, 3, 4].map((row) => {
              const w = 64 - Math.abs(row - 2) * 8;
              return (
                <rect
                  key={row}
                  x={71 - w / 2}
                  y={94 + row * 7}
                  width={w}
                  height="5"
                  rx="1"
                  fill={row < 2 ? "#E9CE7A" : "#2A2320"}
                />
              );
            })}
            <line x1="28" y1="132" x2="114" y2="132" stroke="#2A2320" strokeWidth="2" />
            <text x="12" y="148" fill="#57534E" fontSize="9">
              Precision PLA filament
            </text>
            <text x="12" y="160" fill="#57534E" fontSize="9">
              deposited layer by layer
            </text>
          </g>

          {/* Connector 2 -> 3 */}
          <path d="M323 130 H337" stroke="#9E7B34" strokeWidth="2.2" />
          <polygon points="335,126 342,130 335,134" fill="#9E7B34" />

          {/* Phase 3: Days 6-8 Hand-Paint & Seal */}
          <g transform="translate(340, 46)">
            <rect width="142" height="170" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.2" />
            <rect x="12" y="12" width="66" height="20" rx="2" fill="#934F5B" />
            <text x="45" y="25.5" textAnchor="middle" fill="#FAF5EC" fontSize="9" fontWeight="700">
              DAYS 6-8
            </text>
            <text x="12" y="50" fill="#1C1917" fontSize="12" fontWeight="700">
              Hand-Paint &amp; Seal
            </text>
            {/* Brush + Acrylic pigment palette + protective seal */}
            <path d="M34 102 L106 72" stroke="#2A2320" strokeWidth="4" strokeLinecap="round" />
            <path d="M24 106 C18 110, 22 116, 32 111 Z" fill="#934F5B" />
            <circle cx="38" cy="126" r="8" fill="#2A2320" />
            <circle cx="62" cy="126" r="8" fill="#9E7B34" />
            <circle cx="86" cy="126" r="8" fill="#B76E79" />
            <rect x="102" y="116" width="24" height="20" rx="2" fill="#F3ECE1" stroke="#7C6510" strokeWidth="1.3" />
            <path d="M109 126 L113 130 L121 121" fill="none" stroke="#1D4E32" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <text x="12" y="148" fill="#57534E" fontSize="9">
              Layered fur shading &amp;
            </text>
            <text x="12" y="160" fill="#57534E" fontSize="9">
              matte protective seal
            </text>
          </g>

          {/* Bottom studio timeline rail */}
          <rect x="18" y="228" width="464" height="34" rx="3" fill="#2A2320" />
          <line x1="46" y1="245" x2="454" y2="245" stroke="#FAF5EC" strokeOpacity="0.25" strokeWidth="2" />
          <line x1="46" y1="245" x2="454" y2="245" stroke="#E9CE7A" strokeWidth="2" strokeDasharray="4 4" />
          {[
            { x: 46, label: "Day 1" },
            { x: 182, label: "Day 3" },
            { x: 318, label: "Day 5" },
            { x: 454, label: "Day 8 Ready" },
          ].map((mark) => (
            <g key={mark.label}>
              <circle cx={mark.x} cy="245" r="4.5" fill="#E9CE7A" />
              <text x={mark.x} y="257" textAnchor={mark.x === 46 ? "start" : mark.x === 454 ? "end" : "middle"} fill="#FAF5EC" fontSize="8.5" fontWeight="700">
                {mark.label}
              </text>
            </g>
          ))}
        </svg>
      );

    case 3:
      return (
        <svg
          viewBox="0 0 500 280"
          className="h-auto w-full"
          role="img"
          aria-label="Turntable 360 degree orbital check visual with two clear decision branches: Approve finish to pack or Free studio tweak loop"
        >
          <rect x="6" y="6" width="488" height="268" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.16" />

          <text x="20" y="30" fill="#1C1917" fontSize="10.5" fontWeight="700" letterSpacing="1.3">
            360° TURNTABLE PROOF &amp; DECISION FLOW
          </text>

          {/* Left: Turntable orbital check */}
          <rect x="18" y="44" width="212" height="218" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.16" />
          <ellipse cx="124" cy="186" rx="78" ry="22" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.5" />
          <ellipse cx="124" cy="182" rx="88" ry="28" fill="none" stroke="#9E7B34" strokeWidth="2" strokeDasharray="6 4" />
          <polygon points="204,170 216,181 200,187" fill="#9E7B34" />

          {/* Turntable degree markers */}
          <text x="46" y="216" fill="#57534E" fontSize="8.5" fontWeight="700">0°</text>
          <text x="124" y="224" textAnchor="middle" fill="#7C6510" fontSize="9" fontWeight="700">180°</text>
          <text x="200" y="216" textAnchor="end" fill="#57534E" fontSize="8.5" fontWeight="700">360°</text>

          {/* Pet figurine on turntable */}
          <path d="M104 182 L104 140 C104 122, 114 110, 124 110 C134 110, 144 122, 144 140 L144 182 Z" fill="#2A2320" />
          <circle cx="124" cy="96" r="18" fill="#2A2320" />
          <polygon points="109,84 103,64 119,78" fill="#2A2320" />
          <polygon points="139,84 145,64 129,78" fill="#2A2320" />

          {/* Camera video badge */}
          <rect x="44" y="54" width="160" height="22" rx="2" fill="#2A2320" />
          <circle cx="58" cy="65" r="4" fill="#B76E79" />
          <text x="130" y="68.5" textAnchor="middle" fill="#FAF5EC" fontSize="9" fontWeight="700">
            FULL-ROTATION VIDEO PROOF
          </text>
          <text x="124" y="246" textAnchor="middle" fill="#57534E" fontSize="9">
            Check ears, coat &amp; tail from all angles
          </text>

          {/* Connector to Decision */}
          <path d="M232 150 H252" stroke="#2A2320" strokeWidth="2" />
          <polygon points="249,146 257,150 249,154" fill="#2A2320" />

          {/* Right: Decision branches */}
          {/* Branch 1: Approve finish -> Pack */}
          <g transform="translate(258, 52)">
            <rect width="222" height="88" rx="3" fill="#FFFFFF" stroke="#1D4E32" strokeWidth="1.8" />
            <rect x="12" y="12" width="108" height="20" rx="2" fill="#EFF5F0" />
            <text x="66" y="25.5" textAnchor="middle" fill="#1D4E32" fontSize="9" fontWeight="700">
              BRANCH A · CONFIRMED
            </text>
            <text x="12" y="50" fill="#1C1917" fontSize="12" fontWeight="700">
              Approve finish -&gt; Pack
            </text>
            <text x="12" y="68" fill="#57534E" fontSize="9.5">
              Piece moves to cushioned box &amp; dispatch
            </text>
            <circle cx="196" cy="48" r="14" fill="#EFF5F0" stroke="#1D4E32" strokeWidth="1.5" />
            <path d="M189 48 L194 53 L203 43" fill="none" stroke="#1D4E32" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          {/* Branch 2: Free studio tweak loop */}
          <g transform="translate(258, 162)">
            <rect width="222" height="96" rx="3" fill="#FFFFFF" stroke="#934F5B" strokeWidth="1.8" />
            <rect x="12" y="12" width="114" height="20" rx="2" fill="#F7E8E4" />
            <text x="69" y="25.5" textAnchor="middle" fill="#934F5B" fontSize="9" fontWeight="700">
              BRANCH B · FREE EDITS
            </text>
            <text x="12" y="50" fill="#1C1917" fontSize="12" fontWeight="700">
              Free studio tweak loop
            </text>
            <text x="12" y="68" fill="#57534E" fontSize="9.5">
              Request fur shading or detail fixes at ₹0;
            </text>
            <text x="12" y="81" fill="#57534E" fontSize="9.5">
              new 360° video recorded before shipping
            </text>
            {/* Loop return arrow icon */}
            <path d="M186 42 A13 13 0 1 1 182 58" fill="none" stroke="#934F5B" strokeWidth="2.2" strokeLinecap="round" />
            <polygon points="182,36 190,42 183,46" fill="#934F5B" />
          </g>
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 500 280"
          className="h-auto w-full"
          role="img"
          aria-label="Insured courier route diagram from Jalandhar 144001 through BlueDart insured parcel in cushioned packaging to your PIN code in 11 to 17 days"
        >
          <rect x="6" y="6" width="488" height="268" rx="4" fill="#FAF7F2" stroke="#2A2320" strokeOpacity="0.16" />

          <text x="20" y="30" fill="#1C1917" fontSize="10.5" fontWeight="700" letterSpacing="1.3">
            INSURED COURIER ROUTE · 11-17 DAYS TOTAL
          </text>
          <text x="480" y="30" textAnchor="end" fill="#7C6510" fontSize="9.5" fontWeight="700">
            PAN-INDIA DELIVERY
          </text>

          {/* Curved courier trajectory */}
          <path d="M78 164 Q250 56 422 146" fill="none" stroke="#9E7B34" strokeWidth="2.6" strokeDasharray="6 4" />

          {/* Origin: Jalandhar 144001 */}
          <g transform="translate(78, 164)">
            <circle cx="0" cy="0" r="14" fill="#2A2320" />
            <circle cx="0" cy="0" r="5" fill="#E9CE7A" />
            <rect x="-56" y="24" width="112" height="58" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeOpacity="0.2" />
            <text x="0" y="44" textAnchor="middle" fill="#1C1917" fontSize="10.5" fontWeight="700">
              Jalandhar 144001
            </text>
            <text x="0" y="59" textAnchor="middle" fill="#57534E" fontSize="9">
              Studio dispatch
            </text>
            <text x="0" y="72" textAnchor="middle" fill="#7C6510" fontSize="8.5" fontWeight="700">
              Day 8 handoff
            </text>
          </g>

          {/* Mid-route: BlueDart / Insured Parcel + Cushioned Packaging */}
          <g transform="translate(172, 54)">
            <rect width="156" height="108" rx="3" fill="#FFFFFF" stroke="#2A2320" strokeWidth="1.6" />
            <rect x="0" y="0" width="156" height="24" rx="3" fill="#2A2320" />
            <text x="78" y="15.5" textAnchor="middle" fill="#E9CE7A" fontSize="9" fontWeight="700">
              BLUEDART / INSURED PARCEL
            </text>

            {/* Cushioned packaging indicator */}
            <rect x="16" y="34" width="124" height="44" rx="2" fill="#F3ECE1" stroke="#9E7B34" strokeWidth="1.4" strokeDasharray="3 2" />
            {/* Corner cushion brackets */}
            <path d="M22 44 V39 H27 M134 39 H129 M22 68 V73 H27 M134 68 V73 H129" fill="none" stroke="#934F5B" strokeWidth="2" />
            <rect x="44" y="43" width="68" height="26" rx="2" fill="#FFFFFF" stroke="#2A2320" strokeWidth="1.2" />
            <text x="78" y="59.5" textAnchor="middle" fill="#1C1917" fontSize="8.5" fontWeight="700">
              CUSHIONED BOX
            </text>

            <text x="78" y="96" textAnchor="middle" fill="#57534E" fontSize="8.8" fontWeight="600">
              Insured cushioned packaging · 3-9d transit
            </text>
          </g>

          {/* Destination: Your PIN Code */}
          <g transform="translate(422, 146)">
            <circle cx="0" cy="0" r="15" fill="#934F5B" />
            <path d="M-6 2 L0 -5 L6 2 V7 H-6 Z" fill="#FAF5EC" />
            <rect x="-56" y="24" width="112" height="72" rx="3" fill="#FFFFFF" stroke="#934F5B" strokeWidth="1.6" />
            <text x="0" y="44" textAnchor="middle" fill="#1C1917" fontSize="10.5" fontWeight="700">
              Your PIN Code
            </text>
            <text x="0" y="59" textAnchor="middle" fill="#7C6510" fontSize="9.5" fontWeight="700">
              {DELIVERY_WINDOW_TEXT}
            </text>
            <text x="0" y="73" textAnchor="middle" fill="#57534E" fontSize="8.5">
              48h unboxing cover
            </text>
            <text x="0" y="85" textAnchor="middle" fill="#57534E" fontSize="8.5">
              Free name included
            </text>
          </g>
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
      className="rounded-sm border border-charcoal/15 bg-white p-5 sm:p-7 md:p-8"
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
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-2 rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-charcoal transition-colors hover:border-charcoal hover:bg-cream-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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

      {/* 5 Stage Interactive Step Buttons */}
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
        <div className="lg:col-span-7">
          <StageVectorDiagram stageIndex={activeIndex} />
        </div>

        <div className="lg:col-span-5">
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
