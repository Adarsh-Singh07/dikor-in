import { DISPATCH_DAYS } from "@/lib/catalog";

export interface PincodeEstimate {
  pincode: string;
  regionLabel: string;
  courierMode: string;
  dispatchDays: number;
  transitMinDays: number;
  transitMaxDays: number;
  totalMinDays: number;
  totalMaxDays: number;
  dispatchDateLabel: string;
  deliveryWindowLabel: string;
}

interface ZoneRule {
  test: (pin: string, p2: number) => boolean;
  regionLabel: string;
  courierMode: string;
  transitMinDays: number;
  transitMaxDays: number;
}

const ZONE_RULES: ZoneRule[] = [
  {
    test: (pin) => pin.startsWith("144"),
    regionLabel: "Jalandhar & Doaba",
    courierMode: "Local Express Dispatch",
    transitMinDays: 1,
    transitMaxDays: 2,
  },
  {
    test: (_pin, p2) => (p2 >= 14 && p2 <= 16) || p2 === 13,
    regionLabel: "Punjab & Chandigarh",
    courierMode: "Regional Surface Express",
    transitMinDays: 2,
    transitMaxDays: 2,
  },
  {
    test: (_pin, p2) => p2 === 11 || p2 === 12 || p2 === 17 || p2 === 20 || p2 === 24,
    regionLabel: "Delhi NCR, Haryana, Himachal & West UP",
    courierMode: "North Express Courier",
    transitMinDays: 2,
    transitMaxDays: 3,
  },
  {
    test: (_pin, p2) => p2 === 18 || p2 === 19,
    regionLabel: "Jammu & Kashmir / Ladakh",
    courierMode: "North Hill Air Courier",
    transitMinDays: 3,
    transitMaxDays: 4,
  },
  {
    test: (pin, p2) =>
      pin.startsWith("400") ||
      pin.startsWith("411") ||
      pin.startsWith("500") ||
      pin.startsWith("560") ||
      pin.startsWith("600") ||
      pin.startsWith("700") ||
      p2 === 30 ||
      p2 === 38,
    regionLabel: "Metro Hub (Mumbai, Pune, Bengaluru, Chennai, Hyderabad, Kolkata, Jaipur, Ahmedabad)",
    courierMode: "BlueDart Metro Air Express",
    transitMinDays: 2,
    transitMaxDays: 3,
  },
  {
    test: (_pin, p2) => (p2 >= 21 && p2 <= 28) || (p2 >= 31 && p2 <= 49),
    regionLabel: "Central & West India (UP, Rajasthan, Gujarat, MP, Maharashtra, Goa)",
    courierMode: "Pan-India Air Courier",
    transitMinDays: 3,
    transitMaxDays: 4,
  },
  {
    test: (_pin, p2) => (p2 >= 50 && p2 <= 66) || (p2 >= 70 && p2 <= 74 && !false),
    regionLabel: "South & East India (Telangana, AP, Karnataka, TN, West Bengal)",
    courierMode: "Pan-India Air Courier",
    transitMinDays: 3,
    transitMaxDays: 4,
  },
  {
    test: (pin, p2) => pin.startsWith("744") || (p2 >= 78 && p2 <= 79),
    regionLabel: "Northeast India & Islands",
    courierMode: "Extended Priority Air",
    transitMinDays: 4,
    transitMaxDays: 5,
  },
  {
    test: (_pin, p2) => (p2 >= 67 && p2 <= 69) || (p2 >= 75 && p2 <= 77) || (p2 >= 80 && p2 <= 85),
    regionLabel: "Kerala, Odisha, Bihar & Jharkhand",
    courierMode: "Pan-India Air Courier",
    transitMinDays: 4,
    transitMaxDays: 5,
  },
];

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function isValidIndianPincode(raw: string): boolean {
  return /^[1-9][0-9]{5}$/.test(raw.trim());
}

export function estimateDeliveryByPincode(rawPin: string, referenceDate = new Date()): PincodeEstimate | null {
  const pin = rawPin.trim();
  if (!isValidIndianPincode(pin)) return null;

  const p2 = Number(pin.slice(0, 2));
  const matched =
    ZONE_RULES.find((rule) => rule.test(pin, p2)) ?? {
      regionLabel: "Rest of India",
      courierMode: "Insured Pan-India Express",
      transitMinDays: 3,
      transitMaxDays: 5,
    };

  const totalMinDays = DISPATCH_DAYS + matched.transitMinDays;
  const totalMaxDays = DISPATCH_DAYS + matched.transitMaxDays;

  const dispatchDate = addDays(referenceDate, DISPATCH_DAYS);
  const earliestArrival = addDays(referenceDate, totalMinDays);
  const latestArrival = addDays(referenceDate, totalMaxDays);

  const deliveryWindowLabel =
    totalMinDays === totalMaxDays
      ? formatShortDate(earliestArrival)
      : `${formatShortDate(earliestArrival)} – ${formatShortDate(latestArrival)}`;

  return {
    pincode: pin,
    regionLabel: matched.regionLabel,
    courierMode: matched.courierMode,
    dispatchDays: DISPATCH_DAYS,
    transitMinDays: matched.transitMinDays,
    transitMaxDays: matched.transitMaxDays,
    totalMinDays,
    totalMaxDays,
    dispatchDateLabel: formatShortDate(dispatchDate),
    deliveryWindowLabel,
  };
}
