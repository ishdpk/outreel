// The shot list: the one JSON file that says what a short shows and says. Claude writes it, and
// every later stage reads it. Claude's answer is checked here before anything is downloaded.
// PRD section 11 holds the same format, so change both together.

import { z } from 'zod';

import { STYLES } from './lib/styles.ts';

const Segment = z.object({
  /** Null when the format has no narration. */
  voice: z.string().nullable(),
  screenText: z.string().nullable(),
  /** What to search stock footage for, and what to try if nothing from that fits. */
  query: z.string().min(1),
  backupQuery: z.string().min(1),
  /** What the footage check looks for in the clip. */
  mustShow: z.string().min(1),
  /** Set when a real place is named. */
  placeId: z.string().nullable(),
  /** Set when a fact is stated. */
  sourceUrl: z.url().nullable(),
  /** Clips Claude saw before writing that can fill this shot, best first. Missing in older shorts. */
  clips: z.array(z.string()).optional(),
});

/** Words that belong to the whole video. What each style uses is in stages/script.ts. */
const Overlay = z.object({
  /** On screen from start to end. */
  headline: z.string().nullable(),
  /** Comes at the end of the last shot. */
  closer: z.string().nullable(),
  /** A chat, in order. "me" is the person holding the phone. */
  messages: z.array(z.object({ from: z.enum(['me', 'them']), text: z.string() })),
});
export type Overlay = z.infer<typeof Overlay>;

export const ShotList = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    format: z.enum(['quick', 'list', 'guide']),
    /** Null for a purpose without a city. */
    city: z.string().nullable(),
    title: z.string(),
    /** Missing in older shorts, which have captions. */
    style: z.enum(STYLES).optional(),
    /** Missing for captions, whose words are all in the shots. */
    overlay: Overlay.optional(),
    segments: z.array(Segment).min(1).max(12),
  })
  .refine((shotList) => shotList.format === 'quick' || shotList.segments.every((segment) => segment.voice), {
    message: 'Lists and guides need narration in every segment',
  });

export type ShotList = z.infer<typeof ShotList>;
