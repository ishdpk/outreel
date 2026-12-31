// Sizes, colors and timings of the video, in pixels of the 1080 × 1920 frame. Colors and faces are
// copied from DESIGN.md. It has no imports, because both Node and the browser that draws the video read it.

/** Everything the template needs to draw one short. Files are inside the folder Remotion serves. */
export type VideoProps = {
  shots: { file: string; frames: number; text: string | null }[];
  /** Shown on the first shot. */
  cityLabel: string | null;
  /** Captions if left out. */
  style?: 'group-chat' | 'this-or-that' | 'top-3' | 'one-line' | 'captions';
  /** The words of the whole video, for every style but captions. */
  overlay?: { headline: string | null; closer: string | null; messages: { from: 'me' | 'them'; text: string }[] };
};

export const COMPOSITION = 'quick-clip';
export const FONTS = { text: 'tiktok-sans.ttf' };

export const colors = { bg: '#0b0c0e', ink: '#ece6d8' };

/** How dark the black behind words is. Enough for a contrast of 4.5 to 1 (DESIGN.md) even on a white clip. */
export const shade = 0.6;

/**
 * Where words can go. The app fills the screen with the video, so most iPhones cut about 98 off each
 * side. It draws tabs over the top, and the caption, buttons and dock over the bottom, measured from
 * src/components/clip/. The buttons are on the right and start at about 1140, or 930 on an iPhone SE.
 */
export const textArea = { left: 150, right: 860, top: 280, bottom: 1090 };

/** TikTok Sans for all words. It is free to use in videos, and looks at home among them. Its optical size stops at 36. */
export const text = { size: 60, line: 76, weight: 700, opticalSize: 36 };
/**
 * The city, above the words: Subhead in DESIGN.md, at the size a phone shows the video. It is bone
 * like the words, because the grey for second lines is too dark on our shade over a white clip.
 */
export const label = { size: 34, line: 45, weight: 600, opticalSize: 34, gap: 18 };

/**
 * Where the words of the other styles go: between what TikTok and Instagram draw at the top and the bottom, and left of
 * their buttons. The final check compares the rows above 300 with the clip, so nothing can go there.
 */
export const stage = { left: 80, right: 920, top: 330, bottom: 1400 };
/** When things appear, in seconds. */
export const timing = { typing: 0.7, lastMessage: 2.2, closer: 2, pop: 0.18 };
/** When each message of a chat shows up. The first is there at once, and the last leaves time to read it. */
export function messageTimes(count: number, seconds: number): number[] {
  return Array.from({ length: count }, (_, i) => (count < 2 ? 0 : (i * (seconds - timing.lastMessage)) / (count - 1)));
}

/** The slow fade in DESIGN.md section 6. */
export const fadeSeconds = 0.3;
