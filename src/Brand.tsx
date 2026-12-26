import { useContext } from "react";
import { WeightUnit } from "./units";

// Original launcher silhouette, shared by the themed wordmark and favicon.
const mark =
  "M52 354 69 344 39 296 70 277 100 325 117 314 63 227 106 200 160 287 326 184 271 96 315 69 369 156 386 145 356 98 387 79 417 127 434 116 461 159 444 170 474 218 443 237 413 189 396 200 450 287 407 314 353 227 188 330 242 417 198 444 144 357 127 368 157 416 126 435 96 387 79 398Z";
export function favicon(color: string) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="100" fill="#111314"/><path fill="' +
    color +
    '" d="' +
    mark +
    '"/></svg>';
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
export function Logo() {
  return (
    <strong className="outlift">
      <svg viewBox="0 0 512 512" aria-hidden="true">
        <path fill="currentColor" d={mark} />
      </svg>
      <span>
        Out<i>lift</i>
      </span>
    </strong>
  );
}

export function DumbbellArt() {
  const unit = useContext(WeightUnit);
  return (
    <svg
      className="bell"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 480 300"
    >
      <defs>
        <linearGradient id="steel" x2="0" y2="1">
          <stop stopColor="#23272a" />
          <stop offset=".14" stopColor="#9b9f9c" />
          <stop offset=".21" stopColor="#f2f4f1" />
          <stop offset=".38" stopColor="#676c6b" />
          <stop offset=".74" stopColor="#191c20" />
          <stop offset=".94" stopColor="#8b928a" />
          <stop offset="1" stopColor="#333" />
        </linearGradient>
        <linearGradient id="rubber" x2=".1" y2="1">
          <stop stopColor="#8b908d" />
          <stop offset=".06" stopColor="#414649" />
          <stop offset=".26" stopColor="#252a2c" />
          <stop offset=".55" stopColor="#383c3e" />
          <stop offset=".76" stopColor="#14171b" />
          <stop offset="1" stopColor="#070a0b" />
        </linearGradient>
        <linearGradient id="face" x2=".7" y2="1">
          <stop stopColor="#555c5b" />
          <stop offset=".55" stopColor="#202528" />
          <stop offset="1" stopColor="#0e1012" />
        </linearGradient>
        <linearGradient id="stripeColor" x2="0" y2="1">
          <stop stopColor="color-mix(in srgb,var(--art) 60%,white)" />
          <stop offset=".32" stopColor="var(--art)" />
          <stop
            offset=".82"
            stopColor="color-mix(in srgb,var(--art) 65%,black)"
          />
          <stop
            offset="1"
            stopColor="color-mix(in srgb,var(--art) 28%,black)"
          />
        </linearGradient>
        <pattern id="grip" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0L5 5M5 0L0 5" stroke="#161718" opacity=".55" />
        </pattern>
        <g id="plate">
          <path
            d="M0 -85H37A47 85 0 0 1 37 85H0Z"
            fill="url(#rubber)"
            stroke="#0c1011"
          />
          <ellipse rx="47" ry="85" fill="url(#face)" stroke="#606466" />
          <ellipse
            rx="40"
            ry="74"
            fill="#101315"
            stroke="#060606"
            strokeWidth="3"
          />
          <ellipse rx="37" ry="70" fill="url(#face)" stroke="#43494b" />
        </g>
        <g id="stripe">
          <path
            d="M0 -85H8A47 85 0 0 1 8 85H0A47 85 0 0 0 0 -85"
            fill="url(#stripeColor)"
          />
        </g>
      </defs>
      <g transform="translate(240 150) rotate(-24)">
        <use href="#plate" x="135" />
        <use href="#stripe" x="148" />
        <use href="#plate" x="95" />
        <use href="#stripe" x="108" />
        <use href="#plate" x="56" />
        <rect x="-125" y="-18" width="218" height="36" fill="url(#steel)" />
        <rect x="-90" y="-18" width="138" height="36" fill="url(#grip)" />
        <use href="#plate" x="-115" />
        <use href="#stripe" x="-98" />
        <use href="#plate" x="-155" />
        <use href="#stripe" x="-138" />
        <use href="#plate" x="-195" />
        <use href="#stripe" x="-178" />
        <g
          transform="translate(-195) scale(.55 1)"
          textAnchor="middle"
          fontFamily="Arial,sans-serif"
          fontWeight="900"
          fill="var(--art)"
        >
          <circle r="62" fill="none" stroke="var(--art)" strokeWidth="2" />
          <text fontSize="54" y="10">
            {unit === "kg" ? 20 : 45}
          </text>
          <text fontSize="16" letterSpacing="3" y="33">
            {unit.toUpperCase()}
          </text>
        </g>
      </g>
    </svg>
  );
}
