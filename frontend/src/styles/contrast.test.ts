import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/styles/tokens.css", "utf8");
const color = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1];

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// Every pair of text and background the app uses.
const ON_INK = ["sea-green", "marigold", "coral", "lost-grey", "sea-mist", "page", "panel"];
const PAIRS: [string, string][] = [
  ...ON_INK.map((background): [string, string] => ["ink", background]),
  ["sea-mist", "ink"],
  ["panel", "ink"],
  ["panel", "cerulean-dark"],
  ["panel", "raspberry-dark"],
  ["raspberry-dark", "raspberry-tint"],
  ["raspberry-dark", "panel"],
  ["marigold-text", "panel"],
  ["sea-green-text", "new-tint"],
  ...["panel", "page", "tint", "won-tint", "lost-tint"].map((background): [string, string] => ["sea-green-text", background]),
  ...["panel", "page", "tint"].map((background): [string, string] => ["ink-muted", background]),
  ...["new", "qualified", "proposal", "negotiation", "won", "lost"].map((stage): [string, string] => ["ink-muted", `${stage}-tint`]),
];

test.each(PAIRS)("%s on %s can be read", (text, background) => {
  expect(contrast(color(text), color(background))).toBeGreaterThanOrEqual(4.5);
});
