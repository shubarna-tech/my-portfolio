// Keep the supplied clay artwork intact. All light and signal paths use its native coordinates.
import { readFileSync, writeFileSync } from "node:fs";

const artwork = readFileSync(new URL("../public/devops-hero.webp", import.meta.url)).toString("base64");
const cable = "M425 858 C442 903 411 965 473 1001 C521 1032 590 1027 631 985 C668 946 671 908 743 894";
const check = "M1012 872 L1049 907 Q1053 912 1059 905 L1131 814";
const lights = [[668,418],[667,550],[664,681]];

function statusLight([x,y], index) {
  const start = 0.25 + index * 0.44;
  const slots = Array.from({length:6}, (_,i)=>`
    <rect x="${385+i*33.4}" y="${y+10-i*3.2}" width="6" height="25" rx="3" fill="#90efff" opacity="0">
      <animate attributeName="opacity" begin="${start+i*.056}s" dur=".48s" values="0;.95;0" />
    </rect>`).join("");
  return `${slots}
  <g transform="translate(${x} ${y})">
    <circle r="21" fill="#102543" opacity=".65">
      <animate attributeName="opacity" begin="${start+.29}s" dur=".16s" to="0" fill="freeze"/>
    </circle>
    <g opacity="0">
      <animate attributeName="opacity" begin="${start+.29}s" dur=".54s" values="0;1;.7" keyTimes="0;.27;1" fill="freeze"/>
      <circle r="62" fill="url(#mint)"/>
      <circle r="19" fill="#64ffb4" opacity=".55"/>
      <circle cx="2" cy="-3" r="12" fill="url(#shine)"/>
    </g>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
  width="1402" height="1122" viewBox="0 0 1402 1122" role="img" aria-labelledby="title desc">
  <title id="title">Software delivery</title>
  <desc id="desc">A clay cloud server checks three services, sends a signal along a cable and lights a checkmark on a blue package.</desc>
  <style>@media (prefers-reduced-motion:reduce){#sequence{display:none}}</style>
  <defs>
    <radialGradient id="mint">
      <stop stop-color="#e2fff3"/><stop offset=".32" stop-color="#49ffad" stop-opacity=".63"/>
      <stop offset="1" stop-color="#59ffbf" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shine">
      <stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="spark">
      <stop stop-color="white"/><stop offset=".13" stop-color="#cdffff"/>
      <stop offset=".4" stop-color="#45ccff" stop-opacity=".8"/><stop offset="1" stop-color="#479dff" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="haze" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>
  <image width="1402" height="1122" xlink:href="data:image/webp;base64,${artwork}"/>
  <g id="sequence">
    ${lights.map(statusLight).join("")}
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${cable}" stroke="#6edcff" stroke-width="34" filter="url(#soft)" opacity="0">
        <animate attributeName="opacity" begin="1.65s" dur="1.65s" values="0;.32;.42;0"/>
      </path>
      <g opacity="0">
        <animate attributeName="opacity" begin="1.68s" dur="1.52s" values="0;1;1;0" keyTimes="0;.1;.9;1"/>
        <path d="${cable}" stroke="#a3efff" stroke-width="14" stroke-dasharray="68 600" filter="url(#soft)">
          <animate attributeName="stroke-dashoffset" begin="1.68s" dur="1.52s" from="68" to="-442" fill="freeze"/>
        </path>
        <circle r="40" fill="url(#spark)">
          <animateMotion begin="1.68s" dur="1.52s" path="${cable}" fill="freeze"/>
        </circle>
      </g>
      <g opacity="0">
        <animate attributeName="opacity" begin="3.05s" dur="1.35s" values="0;.9;1;.42" keyTimes="0;.24;.58;1" fill="freeze"/>
        <path d="${check}" stroke="#6fffd2" stroke-width="63" stroke-dasharray="192" filter="url(#haze)">
          <animate attributeName="stroke-dashoffset" begin="3.05s" dur=".68s" from="192" to="0" fill="freeze"/>
        </path>
        <path d="${check}" stroke="#edfff7" stroke-width="39" stroke-dasharray="192">
          <animate attributeName="stroke-dashoffset" begin="3.05s" dur=".68s" from="192" to="0" fill="freeze"/>
        </path>
      </g>
      <g stroke="#3995ff" stroke-width="10" opacity="0">
        <animate attributeName="opacity" begin="3.68s" dur=".72s" values="0;1;.95;0"/>
        <path d="M1090 431l-6 -37 M1146 443l23 -53 M1190 471l36 -26">
          <animateTransform attributeName="transform" type="translate" begin="3.68s" dur=".72s" from="-8 16" to="5 -19" fill="freeze"/>
        </path>
      </g>
    </g>
  </g>
</svg>`;
writeFileSync(new URL("../public/devops-hero-animated.svg",import.meta.url),svg);
