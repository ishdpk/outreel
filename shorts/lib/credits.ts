/** Who made the footage and the music in a short, for showing next to the video. */
export type ShortCredits = { footage: { author: string; url: string }[]; music: string | null; hasAiVoice: boolean };
