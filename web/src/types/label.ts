export type LabelWidth = 1 | 2 | 3 | 4 | 5 | 6;

export interface LabelInput {
  id?: string;
  title: string;
  line1: string;
  line2: string;
  iconSvg: string;
  iconViewBox?: string;  // viewBox crop for iconSvg (A4-canvas SVGs need cropping)
  iconText?: string;
  iconCaption?: string; // small text printed under the symbol, e.g. a bit size like "PH2"
  line2Svg?: string;    // SVG to render in the line-2 box instead of text
  line2ViewBox?: string; // viewBox crop for line2Svg (A4-canvas SVGs need cropping)
  labelWidth?: LabelWidth; // number of gridfinity units wide (37.8 + (n-1)*42 mm)
  font?: string;          // id from LABEL_FONTS
}

