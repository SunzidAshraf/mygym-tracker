import { Capacitor, registerPlugin } from "@capacitor/core";
import type { Journal } from "./data";
export const android = Capacitor.getPlatform() === "android";
export type Days = Record<string, { steps: number; metres: number }>;
export type Motion = {
  walks?: Journal["walks"];
  remaining?: number;
  days: Days;
  running: boolean;
  gps: boolean;
  walkMetres: number;
  ready: boolean;
  supported: boolean;
  health: boolean;
  warning: string;
};
export type Mode = "count" | "gps" | "stop";
export const motion = registerPlugin<{
  read(options?: { day: string }): Promise<Motion>;
  notices(): Promise<void>;
  rest(o: {
    deadline: number;
    sound: boolean;
    vibrate: boolean;
  }): Promise<void>;
  track(o: {
    mode: Mode;
    minutes?: number;
    requiresRunning?: boolean;
  }): Promise<void>;
  compare(): Promise<{ steps: number }>;
  saveFile(o: { name: string; mime: string; content: string }): Promise<void>;
  print(): Promise<void>;
}>("Walking");

// Imports may overlap with the local counter. Never add two device totals.
export function combine(saved: Days = {}, phone: Days = {}) {
  const days = { ...saved };
  for (const [day, n] of Object.entries(phone)) {
    const old = days[day];
    days[day] = {
      steps: Math.max(n.steps, old?.steps ?? 0),
      metres: Math.max(n.metres, old?.metres ?? 0),
    };
  }
  return days;
}
export async function withSteps(data: Journal) {
  if (!android || data.mode !== "personal") return data;
  const current = await motion.read();
  return {
    ...data,
    walks: { ...data.walks, ...current.walks },
    stepDays: combine(data.stepDays, current.days),
  };
}
export function distance(steps: number, cm: number) {
  return (steps * cm) / 100000;
}
export function calibration(metres: number, count: number) {
  const cm = Math.round((metres * 100) / count);
  return Number.isInteger(count) && count > 0 && cm >= 10 && cm <= 200
    ? cm
    : null;
}
export async function download(a: HTMLAnchorElement) {
  if (!android) {
    a.click();
    return;
  }
  const blob = await (await fetch(a.href)).blob();
  const reader = new FileReader();
  const content = await new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  await motion.saveFile({
    name: a.download,
    mime: blob.type.split(";")[0] || "application/octet-stream",
    content,
  });
}
