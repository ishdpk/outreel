// The words of the styles that aren't captions: a chat, a question with two sides, a ranking, or one line.
// Everything sits on its own box or bubble, so it can be read over any clip. Dark boxes are never darker than
// `shade`, because the final check takes anything darker for a broken picture.

import type { ReactNode } from 'react';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

import { messageTimes, shade, stage, timing, type VideoProps } from './layout.ts';

type Props = Required<Pick<VideoProps, 'shots' | 'style' | 'overlay'>>;

const font = { fontFamily: 'TikTok Sans', fontVariationSettings: "'opsz' 36, 'wght' 700", overflowWrap: 'anywhere' } as const;
const dark = `rgba(0, 0, 0, ${shade})`;
const width = stage.right - stage.left;

export function OverlayWords({ shots, style, overlay }: Props) {
  if (style === 'group-chat') return <Chat shots={shots} overlay={overlay} />;
  if (style === 'top-3') return <Ranking shots={shots} overlay={overlay} />;
  if (style === 'this-or-that') return <Sides shots={shots} overlay={overlay} />;
  return <Headline top={620}>{overlay.headline}</Headline>;
}

/** The city, small and below the other words. */
export function City({ name }: { name: string }) {
  return (
    <div style={{ position: 'absolute', left: stage.left, width, top: stage.bottom - 70, display: 'flex' }}>
      <div style={{ ...font, fontSize: 36, lineHeight: '46px', color: 'white', backgroundColor: dark, borderRadius: 14, padding: '10px 22px' }}>{name}</div>
    </div>
  );
}

function Headline({ children, top = stage.top }: { children: ReactNode; top?: number }) {
  return (
    <div style={{ position: 'absolute', left: stage.left, width, top, display: 'flex', justifyContent: 'center' }}>
      <div style={{ ...font, fontSize: 62, lineHeight: '76px', color: '#111', backgroundColor: 'white', borderRadius: 24, padding: '18px 34px', textAlign: 'center', textWrap: 'balance' }}>{children}</div>
    </div>
  );
}

function Chat({ shots, overlay }: Pick<Props, 'shots' | 'overlay'>) {
  const { fps } = useVideoConfig();
  const now = useCurrentFrame() / fps;
  const { messages } = overlay;
  const times = messageTimes(messages.length, shots.reduce((sum, { frames }) => sum + frames, 0) / fps);
  return (
    <div style={{ position: 'absolute', left: stage.left, width, top: stage.top + 60, display: 'flex', flexDirection: 'column' }}>
      {messages.map(({ from, text }, i) => {
        const isMe = from === 'me';
        const isTyping = !isMe && i > 0 && now < times[i] && now >= times[i] - timing.typing;
        if (now < times[i] && !isTyping) return null;
        const gap = i === 0 ? 0 : messages[i - 1].from === from ? 10 : 26;
        const bubble = { ...font, fontVariationSettings: "'opsz' 36, 'wght' 500", fontSize: 50, lineHeight: '62px', maxWidth: 640, padding: '18px 32px', borderRadius: 44, marginTop: gap } as const;
        return (
          <div key={i} style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
            <Pop from={i === 0 ? null : isTyping ? times[i] - timing.typing : times[i]} side={isMe ? 'right' : 'left'}>
              <div style={{ ...bubble, color: isMe ? 'white' : '#111', backgroundColor: isMe ? '#0a7cff' : '#e9e9eb' }}>{isTyping ? <Dots /> : text}</div>
            </Pop>
          </div>
        );
      })}
    </div>
  );
}

function Dots() {
  const frame = useCurrentFrame();
  return (
    <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center', height: 62 }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#8e8e93', opacity: Math.floor(frame / 5) % 3 === i ? 1 : 0.45 }} />
      ))}
    </span>
  );
}

/** The question stays, the side on screen changes with its shot, and the closer takes its place at the end. */
function Sides({ shots, overlay }: Pick<Props, 'shots' | 'overlay'>) {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const starts = startsOf(shots);
  const total = shots.reduce((sum, { frames }) => sum + frames, 0);
  const closerAt = total / fps - timing.closer;
  const isClosing = frame / fps >= closerAt;
  const index = starts.findLastIndex((start) => frame >= start);
  return (
    <>
      <Headline>{overlay.headline}</Headline>
      <div style={{ position: 'absolute', left: stage.left, width, top: 1080, display: 'flex', justifyContent: 'center' }}>
        <Pop key={isClosing ? 'closer' : index} from={isClosing ? closerAt : starts[index] / fps}>
          <div style={{ ...font, fontSize: isClosing ? 58 : 92, lineHeight: isClosing ? '72px' : '108px', color: 'white', backgroundColor: dark, borderRadius: 28, padding: '18px 40px', textAlign: 'center', textWrap: 'balance' }}>
            {isClosing ? overlay.closer : shots[index].text}
          </div>
        </Pop>
      </div>
    </>
  );
}

/** All three numbers are there from the start, so viewers wait for the last one. */
function Ranking({ shots, overlay }: Pick<Props, 'shots' | 'overlay'>) {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const starts = startsOf(shots);
  return (
    <>
      <Headline>{overlay.headline}</Headline>
      <div style={{ position: 'absolute', left: stage.left, width, top: 780, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 22 }}>
        {shots.map((_, row) => {
          // Number 1 is on top, and comes last.
          const shot = shots.length - 1 - row;
          const isShown = frame >= starts[shot];
          return (
            <div key={row} style={{ ...font, display: 'flex', gap: 22, fontSize: 56, lineHeight: '70px', color: 'white', backgroundColor: dark, borderRadius: 22, padding: '14px 30px' }}>
              <span>{row + 1}.</span>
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
