import type { LetterFont } from "./types";

export interface WritingFontOption {
  id: LetterFont;
  label: string;
  hint: string;
  className: string;
  /** CSS font-size paired with fixed 34px line-height so switching fonts causes zero vertical shift */
  styleClass: string;
}

export const WRITING_FONTS: WritingFontOption[] = [
  {
    id: "serif",
    label: "serif",
    hint: "newsreader",
    className: "font-[family-name:var(--font-newsreader)]",
    styleClass: "font-[family-name:var(--font-newsreader)] text-[20px] leading-[34px]",
  },
  {
    id: "editorial",
    label: "editorial",
    hint: "lora book",
    className: "font-[family-name:var(--font-lora)]",
    styleClass: "font-[family-name:var(--font-lora)] text-[19px] leading-[34px]",
  },
  {
    id: "sans",
    label: "clean sans",
    hint: "inter",
    className: "font-[family-name:var(--font-inter)]",
    styleClass: "font-[family-name:var(--font-inter)] text-[18px] leading-[34px]",
  },
  {
    id: "typewriter",
    label: "typewriter",
    hint: "ibm mono",
    className: "font-[family-name:var(--font-mono-writing)]",
    styleClass: "font-[family-name:var(--font-mono-writing)] text-[16px] leading-[34px]",
  },
  {
    id: "handwriting",
    label: "handwritten",
    hint: "caveat",
    className: "font-[family-name:var(--font-caveat)]",
    styleClass: "font-[family-name:var(--font-caveat)] text-[25px] leading-[34px]",
  },
  {
    id: "note",
    label: "pen note",
    hint: "kalam",
    className: "font-[family-name:var(--font-note)]",
    styleClass: "font-[family-name:var(--font-note)] text-[19px] leading-[34px]",
  },
];

export function getWritingFont(id?: LetterFont): WritingFontOption {
  return WRITING_FONTS.find((f) => f.id === id) ?? WRITING_FONTS[0];
}
