// How large words can be so that they stay in their part of the safe area. It guesses each letter's width a little too
// wide, so the words may come out smaller than they had to, but never run over. quick-clip.test.ts draws the longest
// ones to check. It only imports the layout, because the browser that draws the video reads it.

import { boxes, safe } from './layout.ts';

const narrowWidth = safe.rightBesideButtons - safe.left;

/** The height of a line, for letters of this size. */
export function lineOf(size: number): number {
  return Math.round(size * 1.24);
}

/** Widths of TikTok Sans in bold, for letters of size 1. */
function widthOf(text: string): number {
  return [...text].reduce((sum, letter) => sum + (/[ .,!'’ijlI:;|]/.test(letter) ? 0.29 : /[mwMWOQ%&@]/.test(letter) || letter > '\u024f' ? 1 : /[A-Z0-9]/.test(letter) ? 0.76 : 0.61), 0);
}

/** How many lines the words take, or Infinity if one of them would be broken in two. */
export function linesOf(text: string, width: number, size: number): number {
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const length = widthOf(word) * size;
    if (length > width) return Infinity;
    const withSpace = used === 0 ? length : used + widthOf(' ') * size + length;
    if (withSpace > width) lines += 1;
    used = withSpace > width ? length : withSpace;
  }
  return lines;
}

/** The first size that fits, or the last one. */
function firstThat(sizes: number[], fits: (size: number) => boolean): number {
  return sizes.find(fits) ?? sizes.at(-1)!;
}

export function headlineSize(text: string, width: number): number {
  const { padX, maxLines } = boxes.headline;
  return firstThat([62, 56, 50, 44, 38], (size) => linesOf(text, width - 2 * padX, size) <= maxLines);
}

export function citySize(name: string): number {
  return firstThat([36, 32, 28, 24, 20], (size) => linesOf(name, narrowWidth - 2 * boxes.city.padX, size) <= 1);
}

export function sideSize(text: string): number {
  return firstThat([92, 80, 70, 60, 50, 40, 34], (size) => linesOf(text, narrowWidth - 2 * boxes.side.padX, size) <= 2);
}

export function closerSize(text: string): number {
  return firstThat([58, 52, 46, 40, 34], (size) => linesOf(text, narrowWidth - 2 * boxes.side.padX, size) <= 3);
}

/** One size for all rows. */
export function rankingSize(labels: string[]): number {
  const { padY, padX, numberGap, gap, top } = boxes.ranking;
  return firstThat([56, 50, 44, 38, 32, 28], (size) => {
    const width = narrowWidth - 2 * padX - numberGap - widthOf('3.') * size;
    const rows = labels.map((label) => linesOf(label, width, size) * lineOf(size) + 2 * padY);
    return top + sum(rows) + gap * (labels.length - 1) <= safe.bottom;
  });
}

/** One size for all bubbles. */
export function chatSize(messages: string[]): number {
  const { padY, padX, maxWidth, gap, top } = boxes.chat;
  return firstThat([50, 46, 42, 38, 34, 30, 26], (size) => {
    const bubbles = messages.map((text) => linesOf(text, maxWidth - 2 * padX, size) * lineOf(size) + 2 * padY);
    return top + sum(bubbles) + gap * (messages.length - 1) <= safe.bottom;
  });
}

const sum = (heights: number[]) => heights.reduce((total, height) => total + height, 0);
