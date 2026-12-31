// The words of the styles that aren't captions: a chat, a question with two sides, a ranking, or one line.
// Everything sits on its own box or bubble, so it can be read over any clip. Dark boxes are never darker than
// `shade`, because the final check takes anything darker for a broken picture.

import type { ReactNode } from 'react';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

import { video } from '../config.ts';
import { chatSize, citySize, closerSize, headlineSize, lineOf, rankingSize, sideSize } from './fit.ts';
import { boxes, messageTimes, safe, shade, timing, type VideoProps } from './layout.ts';

type Props = Required<Pick<VideoProps, 'shots' | 'style' | 'overlay' | 'cityLabel'>>;
type Words = Pick<Props, 'shots' | 'overlay'> & { city: string | null };

const font = { fontFamily: 'TikTok Sans', fontVariationSettings: "'opsz' 36, 'wght' 700", overflowWrap: 'anywhere' } as const;
const dark = `rgba(0, 0, 0, ${shade})`;
/** Above the buttons, and beside them. */
const wide = { position: 'absolute', left: safe.left, width: safe.right - safe.left } as const;
const narrow = { position: 'absolute', left: safe.left, width: safe.rightBesideButtons - safe.left } as const;
const column = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: boxes.city.gap } as const;

export function OverlayWords({ shots, style, overlay, cityLabel }: Props) {
  // Only on the first shot. Nothing may move when it goes.
  const city = useCurrentFrame() < shots[0].frames ? cityLabel : null;
  const words = { shots, overlay, city };
  if (style === 'group-chat') return <Chat {...words} hasCity={cityLabel !== null} />;
  if (style === 'top-3') return <Ranking {...words} />;
  if (style === 'this-or-that') return <Sides {...words} />;
  return (
    <div style={{ ...wide, ...column, bottom: video.height - safe.buttonsFrom }}>
      <City name={city} />
      <Headline width={wide.width}>{overlay.headline}</Headline>
    </div>
  );
}

/** The city, small and next to the other words. */
function City({ name }: { name: string | null }) {
  if (name === null) return null;
  const size = citySize(name);
  const { padY, padX } = boxes.city;
  return <div style={{ ...font, fontSize: size, lineHeight: `${lineOf(size)}px`, color: 'white', backgroundColor: dark, borderRadius: 14, padding: `${padY}px ${padX}px`, textAlign: 'center' }}>{name}</div>;
}

function Headline({ children, width }: { children: string | null; width: number }) {
  const size = headlineSize(children ?? '', width);
  const { padY, padX } = boxes.headline;
  return <div style={{ ...font, fontSize: size, lineHeight: `${lineOf(size)}px`, color: '#111', backgroundColor: 'white', borderRadius: 24, padding: `${padY}px ${padX}px`, textAlign: 'center', textWrap: 'balance' }}>{children}</div>;
}

function Chat({ shots, overlay, city, hasCity }: Words & { hasCity: boolean }) {
  const { fps } = useVideoConfig();
  const now = useCurrentFrame() / fps;
  const { messages } = overlay;
  const times = messageTimes(messages.length, shots.reduce((sum, { frames }) => sum + frames, 0) / fps);
  const { padY, padX, maxWidth, nearGap, gap: farGap, top } = boxes.chat;
  const size = chatSize(messages.map(({ text }) => text));
  return (
    <>
      {hasCity && <div style={{ ...narrow, top: safe.top, display: 'flex' }}><City name={city} /></div>}
      <div style={{ ...narrow, top, display: 'flex', flexDirection: 'column' }}>
        {messages.map(({ from, text }, i) => {
          const isMe = from === 'me';
          const isTyping = !isMe && i > 0 && now < times[i] && now >= times[i] - timing.typing;
          if (now < times[i] && !isTyping) return null;
          const gap = i === 0 ? 0 : messages[i - 1].from === from ? nearGap : farGap;
          const bubble = { ...font, fontVariationSettings: "'opsz' 36, 'wght' 500", fontSize: size, lineHeight: `${lineOf(size)}px`, maxWidth, padding: `${padY}px ${padX}px`, borderRadius: 44, marginTop: gap } as const;
          return (
            <div key={i} style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
              <Pop from={i === 0 ? null : isTyping ? times[i] - timing.typing : times[i]} side={isMe ? 'right' : 'left'}>
                <div style={{ ...bubble, color: isMe ? 'white' : '#111', backgroundColor: isMe ? '#0a7cff' : '#e9e9eb' }}>{isTyping ? <Dots height={lineOf(size)} /> : text}</div>
              </Pop>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Dots({ height }: { height: number }) {
  const frame = useCurrentFrame();
  return (
    <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center', height }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#8e8e93', opacity: Math.floor(frame / 5) % 3 === i ? 1 : 0.45 }} />
      ))}
    </span>
  );
}

/** The question stays, the side on screen changes with its shot, and the closer takes its place at the end. */
function Sides({ shots, overlay, city }: Words) {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const starts = startsOf(shots);
  const total = shots.reduce((sum, { frames }) => sum + frames, 0);
  const closerAt = total / fps - timing.closer;
  const isClosing = frame / fps >= closerAt;
  const index = starts.findLastIndex((start) => frame >= start);
  const shown = (isClosing ? overlay.closer : shots[index].text) ?? '';
  const size = isClosing ? closerSize(shown) : sideSize(shown);
  const { padY, padX } = boxes.side;
  return (
    <>
      <div style={{ ...narrow, ...column, top: safe.top }}>
        <Headline width={narrow.width}>{overlay.headline}</Headline>
        <City name={city} />
      </div>
      <div style={{ ...narrow, bottom: video.height - safe.bottom, display: 'flex', justifyContent: 'center' }}>
        <Pop key={isClosing ? 'closer' : index} from={isClosing ? closerAt : starts[index] / fps}>
          <div style={{ ...font, fontSize: size, lineHeight: `${lineOf(size)}px`, color: 'white', backgroundColor: dark, borderRadius: 28, padding: `${padY}px ${padX}px`, textAlign: 'center', textWrap: 'balance' }}>{shown}</div>
        </Pop>
      </div>
    </>
  );
}

/** All three numbers are there from the start, so viewers wait for the last one. */
function Ranking({ shots, overlay, city }: Words) {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const starts = startsOf(shots);
  const { padY, padX, numberGap, gap, top } = boxes.ranking;
  const size = rankingSize(shots.map(({ text }) => text ?? ''));
  return (
    <>
      <div style={{ ...wide, ...column, top: safe.top }}>
        <Headline width={wide.width}>{overlay.headline}</Headline>
        <City name={city} />
      </div>
      <div style={{ ...narrow, top, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap }}>
        {shots.map((_, row) => {
          // Number 1 is on top, and comes last.
          const shot = shots.length - 1 - row;
          const isShown = frame >= starts[shot];
          return (
            <div key={row} style={{ ...font, display: 'flex', gap: numberGap, fontSize: size, lineHeight: `${lineOf(size)}px`, color: 'white', backgroundColor: dark, borderRadius: 22, padding: `${padY}px ${padX}px` }}>
              <span style={{ flexShrink: 0 }}>{row + 1}.</span>
              {isShown && <Pop from={starts[shot] / fps} side="left">{shots[shot].text}</Pop>}
            </div>
          );
        })}
      </div>
    </>
  );
}

function startsOf(shots: Props['shots']): number[] {
  return shots.map((_, i) => shots.slice(0, i).reduce((sum, { frames }) => sum + frames, 0));
}

/** Grows into place, starting at a time in seconds. Null is there at once. */
function Pop({ from, side, children }: { from: number | null; side?: 'left' | 'right'; children: ReactNode }) {
  const now = useCurrentFrame() / useVideoConfig().fps;
  const since = from === null ? 1 : now - from;
  const scale = interpolate(since, [0, timing.pop], [0.7, 1], { easing: Easing.out(Easing.back(1.6)), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <div style={{ transform: `scale(${scale})`, transformOrigin: side ? `${side} center` : 'center' }}>{children}</div>;
}
