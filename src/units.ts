import { createContext } from "react";
export type Unit = "kg" | "lb";
export const WeightUnit = createContext<Unit>("kg");
const poundsToKg = 0.45359237;
export const toKg = (value: number, unit: Unit = "kg") =>
  unit === "lb" ? Number((value * poundsToKg).toFixed(11)) : value;
export const displayWeight = (kg: number, unit: Unit) =>
  Number((unit === "lb" ? kg / poundsToKg : kg).toFixed(3));
export function loadKg(x: { first: string; unit?: Unit }) {
  return toKg(Number(x.first.replace(",", ".")), x.unit);
}
export function loadText(x: { first: string; unit?: Unit }, unit: Unit) {
  if (!x.first || (x.unit ?? "kg") === unit) return x.first;
  const value = loadKg(x);
  return Number.isFinite(value) ? String(displayWeight(value, unit)) : x.first;
}
export const bmi = (kg: number, cm: number) =>
  Number((kg / (cm / 100) ** 2).toFixed(1));
