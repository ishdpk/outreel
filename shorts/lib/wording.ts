// Notices lines that sound like an AI wrote them. This is about taste, not about what is true or
// allowed, so it sends a script back once and never drops a topic. See docs/writing-style.md.

const TELLS: { name: string; words: RegExp }[] = [
  { name: 'an ad phrase', words: /\b(indulge|savou?r|embrace|elevate|unwind|discover|experience|surrender|immerse|escape to|treat yourself|lose yourself|find yourself|step into|dive into|say hello to|get ready (to|for)|look no further|hidden gems?|must-(try|see|visit)|bucket list|foodies?|wanderlust|adventure awaits|memories)\b/i },
  { name: 'poetry', words: /\b(symphony|tapestry|whispers?|whispering|dances|dancing (light|flames?|shadows?)|embers of|magic(al)?|mesmeri[sz]ing|enchant\w*|breathtaking|unforgettable|timeless|serene|bliss(ful)?|perfection|heavenly|mouth-?watering|golden (glow|hour)|unfolds?|awaits|settles? (over|in)|lingers?|love letter|poetry|soul|to die for|flavou?r explosion)\b/i },
  { name: 'an AI sentence pattern', words: /\b(not just|isn['’]t just|more than just|not only|every (bite|sip|moment|corner|slice) (is|tells|has|feels|brings|counts)|one (bite|sip|step|slice) at a time|where \w+ meets \w+|meets \w+ in|in every (bite|sip|moment|corner|slice)|the art of|nothing beats|there['’]s something about|pure \w+|sheer \w+)\b/i },
  { name: 'a dash or semicolon', words: /[–—;]|\s-\s/ },
  { name: 'a list of three', words: /\b\w+, \w+(,| and|, and) \w+[.?]?$|^\w+\. \w+\. \w+\.?$/i },
];

/** What to change, one line for each. Empty if the lines sound fine. Only captions are compared with each other, because a question repeats its two sides. */
export function wordingProblems(lines: (string | null)[], canCompareStarts = true): string[] {
  const problems = lines.flatMap((line) =>
    TELLS.flatMap(({ name, words }) => {
      const found = line === null ? null : words.exec(line);
      return found ? [`"${line}": "${found[0].trim()}" sounds like an AI wrote it (${name}). Say it the way a friend would text it`] : [];
    }),
  );
  if (!canCompareStarts) return problems;
  const starts = lines.flatMap((line) => line?.toLowerCase().match(/[\p{L}'’]+/u)?.[0] ?? []);
  const twice = starts.find((word, i) => starts.indexOf(word) !== i);
  if (twice) problems.push(`More than one line starts with "${twice}". Start each one differently`);
  return problems;
}
