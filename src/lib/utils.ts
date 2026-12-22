import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-LK")}`;
}

export function calcDiscountPercent(
  price: number,
  compareAtPrice?: number
): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const SRI_LANKA_DISTRICTS = [
  { name: "Colombo", fee: 350, extraPerKg: 120, eta: "Same Day / 24h", zoneGroup: "Western Metro" },
  { name: "Gampaha", fee: 400, extraPerKg: 120, eta: "1–2 Days", zoneGroup: "Western Metro" },
  { name: "Kalutara", fee: 420, extraPerKg: 140, eta: "1–2 Days", zoneGroup: "Western Metro" },
  { name: "Kandy", fee: 480, extraPerKg: 150, eta: "2–3 Days", zoneGroup: "Central" },
  { name: "Galle", fee: 480, extraPerKg: 150, eta: "2–3 Days", zoneGroup: "Southern" },
  { name: "Matara", fee: 520, extraPerKg: 150, eta: "2–3 Days", zoneGroup: "Southern" },
  { name: "Hambantota", fee: 550, extraPerKg: 150, eta: "2–4 Days", zoneGroup: "Southern" },
  { name: "Kurunegala", fee: 480, extraPerKg: 150, eta: "2–3 Days", zoneGroup: "North Western" },
  { name: "Puttalam", fee: 500, extraPerKg: 150, eta: "2–3 Days", zoneGroup: "North Western" },
  { name: "Kegalle", fee: 460, extraPerKg: 150, eta: "1–3 Days", zoneGroup: "Sabaragamuwa" },
  { name: "Ratnapura", fee: 520, extraPerKg: 150, eta: "2–3 Days", zoneGroup: "Sabaragamuwa" },
  { name: "Matale", fee: 500, extraPerKg: 150, eta: "2–3 Days", zoneGroup: "Central" },
  { name: "Nuwara Eliya", fee: 550, extraPerKg: 160, eta: "2–4 Days", zoneGroup: "Central" },
  { name: "Badulla", fee: 580, extraPerKg: 160, eta: "3–4 Days", zoneGroup: "Uva" },
  { name: "Monaragala", fee: 580, extraPerKg: 160, eta: "3–4 Days", zoneGroup: "Uva" },
  { name: "Anuradhapura", fee: 550, extraPerKg: 160, eta: "2–4 Days", zoneGroup: "North Central" },
  { name: "Polonnaruwa", fee: 560, extraPerKg: 160, eta: "2–4 Days", zoneGroup: "North Central" },
  { name: "Ampara", fee: 620, extraPerKg: 180, eta: "3–5 Days", zoneGroup: "Eastern" },
  { name: "Batticaloa", fee: 620, extraPerKg: 180, eta: "3–5 Days", zoneGroup: "Eastern" },
  { name: "Trincomalee", fee: 620, extraPerKg: 180, eta: "3–5 Days", zoneGroup: "Eastern" },
  { name: "Jaffna", fee: 650, extraPerKg: 180, eta: "3–5 Days", zoneGroup: "Northern" },
  { name: "Vavuniya", fee: 600, extraPerKg: 180, eta: "3–4 Days", zoneGroup: "Northern" },
  { name: "Mannar", fee: 650, extraPerKg: 180, eta: "3–5 Days", zoneGroup: "Northern" },
  { name: "Kilinochchi", fee: 650, extraPerKg: 180, eta: "3–5 Days", zoneGroup: "Northern" },
  { name: "Mullaitivu", fee: 650, extraPerKg: 180, eta: "3–5 Days", zoneGroup: "Northern" },
] as const;
