import Dexie from "dexie";
import type { Mode } from "./data";

// Dark and light palettes have separate shades for readable labels and buttons.
export const colors = [
  ["Lime", "#b9ff39", "#416800"],
  ["Fern", "#8de580", "#216b36"],
  ["Mint", "#5de5b0", "#00694c"],
  ["Teal", "#49ddce", "#006963"],
  ["Aqua", "#5cddff", "#00667d"],
  ["Sky", "#87caff", "#095f9a"],
  ["Blue", "#94afff", "#244eb2"],
  ["Indigo", "#b6afff", "#5145b2"],
  ["Violet", "#c89cff", "#7235b5"],
  ["Orchid", "#ed9af7", "#8a328f"],
  ["Pink", "#ff99cc", "#9e2265"],
  ["Rose", "#ff96ab", "#ab2246"],
  ["Coral", "#ff9988", "#a7301c"],
  ["Tangerine", "#ffb36c", "#994700"],
  ["Amber", "#ffca58", "#825400"],
  ["Sun", "#f5e865", "#6f6000"],
  ["Sand", "#e9caab", "#775237"],
  ["Slate", "#c5d2e2", "#44576d"],
] as const;
export type Appearance = {
  mode: "dark" | "light" | "system";
  accent: number;
  visibility: number;
};
export const initial: Appearance = { mode: "dark", accent: 0, visibility: 15 };
// Device-only preferences stay out of portable workout backups.
const db = new Dexie("mygym-appearance");
db.version(1).stores({ settings: "", pictures: "" });
const settings = db.table<Appearance, string>("settings");
const pictures = db.table<Blob, Mode>("pictures");
export const appearance = {
  read: async () => (await settings.get("theme")) ?? initial,
  change: async (patch: Partial<Appearance>) =>
    db.transaction("rw", settings, async () => {
      const current = (await settings.get("theme")) ?? initial;
      await settings.put({ ...current, ...patch }, "theme");
    }),
  picture: (mode: Mode) => pictures.get(mode),
  remove: (mode: Mode) => pictures.delete(mode),
  save: (mode: Mode, photo: Blob) => pictures.put(photo, mode),
};

export async function preparePicture(file: File) {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml")
    throw Error("Choose a photo such as JPEG, PNG or WebP.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Image processing unavailable");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("Cannot resize photo"))),
        "image/webp",
        0.85,
      ),
    );
  } finally {
    bitmap.close();
  }
}
