/**
 * Label typefaces. All except Helvetiker (three.js, public domain-style
 * license) are SIL Open Font License fonts from Google Fonts via Fontsource;
 * license texts are in public/fonts.
 */
export interface LabelFont {
  id: string;
  name: string;
  /** File under public/: a three.js typeface JSON or a WOFF font. */
  file: string;
  /** CSS family and weight used to show the font in the picker. */
  css: string;
  weight: number;
  note: string;
}

export const LABEL_FONTS: LabelFont[] = [
  { id: "helvetiker", name: "Helvetiker", file: "helvetiker_bold.typeface.json", css: "Helvetica, Arial, sans-serif", weight: 700, note: "Classic" },
  { id: "inter", name: "Inter", file: "fonts/inter-latin-800-normal.woff", css: "Inter", weight: 800, note: "Crisp and modern" },
  { id: "atkinson", name: "Atkinson Hyperlegible", file: "fonts/atkinson-hyperlegible-latin-700-normal.woff", css: "Atkinson Hyperlegible", weight: 700, note: "Easiest to read" },
  { id: "oswald", name: "Oswald", file: "fonts/oswald-latin-700-normal.woff", css: "Oswald", weight: 700, note: "Narrow, fits long text" },
  { id: "fredoka", name: "Fredoka", file: "fonts/fredoka-latin-700-normal.woff", css: "Fredoka", weight: 700, note: "Round and friendly" },
  { id: "jetbrains", name: "JetBrains Mono", file: "fonts/jetbrains-mono-latin-800-normal.woff", css: "JetBrains Mono", weight: 800, note: "Monospace" },
];

export const DEFAULT_FONT = "helvetiker";
