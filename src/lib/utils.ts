import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-LK")}`;
}

export function calcDiscountPercent(price: number, compareAtPrice?: number): number {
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
  { name: "Colombo", fee: 350, eta: "Same Day / 24h" },
  { name: "Gampaha", fee: 400, eta: "1–2 Days" },
  { name: "Kalutara", fee: 450, eta: "1–2 Days" },
  { name: "Kandy", fee: 500, eta: "2–3 Days" },
  { name: "Galle", fee: 500, eta: "2–3 Days" },
  { name: "Matara", fee: 550, eta: "2–3 Days" },
  { name: "Kurunegala", fee: 500, eta: "2–3 Days" },
  { name: "Negombo", fee: 400, eta: "1–2 Days" },
  { name: "Jaffna", fee: 650, eta: "3–4 Days" },
  { name: "Anuradhapura", fee: 550, eta: "2–3 Days" },
  { name: "Ratnapura", fee: 550, eta: "2–3 Days" },
  { name: "Badulla", fee: 600, eta: "3–4 Days" },
  { name: "Trincomalee", fee: 650, eta: "3–4 Days" },
  { name: "Batticaloa", fee: 650, eta: "3–4 Days" },
] as const;
