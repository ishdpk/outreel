// What a quick clip looks like: each shot with its words, and nothing after the last one. The styles other
// than captions are drawn in overlay.tsx.
// The music is added afterwards by FFmpeg.

import { loadFont } from '@remotion/fonts';
import { Video } from '@remotion/media';
import type { ReactNode } from 'react';
import { AbsoluteFill, Easing, interpolate, Series, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

import { video } from '../config.ts';
import { OverlayWords, City } from './overlay.tsx';
import { colors, fadeSeconds, FONTS, label, shade, text, textArea, type VideoProps } from './layout.ts';

// Rendering waits for it, and fails if it is missing.
void loadFont({ family: 'TikTok Sans', url: staticFile(FONTS.text), weight: '300 900' });

export function QuickClip({ shots, cityLabel, style = 'captions', overlay }: VideoProps) {
  return (
    <AbsoluteFill style={{ backgroundColor: colors.bg }}>
      <Series>
        {shots.map((shot, index) => (
          <Series.Sequence key={shot.file} durationInFrames={shot.frames}>
            <Video src={staticFile(shot.file)} muted disallowFallbackToOffthreadVideo style={{ width: '100%', height: '100%' }} />
            {!overlay && <Words text={shot.text} city={index === 0 ? cityLabel : null} />}
            {overlay && index === 0 && cityLabel !== null && <City name={cityLabel} />}
          </Series.Sequence>
        ))}
      </Series>
      {overlay && <OverlayWords shots={shots} style={style} overlay={overlay} />}
    </AbsoluteFill>
  );
}

/**
 * The city's name and Claude's words, or either one alone, at the bottom of the text area. The shade is as tall as the words, however many lines there
 * are, and fades out above and below them. The app has its own shade at the bottom.
 */
function Words({ text: words, city }: { text: string | null; city: string | null }) {
  if (words === null && city === null) return null;
  const dark = `rgba(0, 0, 0, ${shade})`;
  const fade = { position: 'absolute', left: 0, right: 0 } as const;
  return (
    <FadeIn>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: video.height - textArea.bottom,
          padding: `0 ${video.width - textArea.right}px 0 ${textArea.left}px`,
          backgroundColor: dark,
          color: colors.ink,
          fontFamily: 'TikTok Sans',
          fontSize: text.size,
          lineHeight: `${text.line}px`,
          fontVariationSettings: `'opsz' ${text.opticalSize}, 'wght' ${text.weight}`,
          fontVariantNumeric: 'lining-nums',
          textWrap: 'balance',
          overflowWrap: 'anywhere',
        }}>
        <div style={{ ...fade, bottom: '100%', height: 360, background: `linear-gradient(to top, ${dark}, transparent)` }} />
        {city !== null && (
          <div
            style={{
              fontSize: label.size,
              lineHeight: `${label.line}px`,
              fontVariationSettings: `'opsz' ${label.opticalSize}, 'wght' ${label.weight}`,
              marginBottom: words === null ? 0 : label.gap,
            }}>
            {city}
          </div>
        )}
        {words}
        <div style={{ ...fade, top: '100%', height: 700, background: `linear-gradient(to bottom, ${dark}, transparent)` }} />
      </div>
    </FadeIn>
  );
}

function FadeIn({ children }: { children: ReactNode }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, fadeSeconds * fps], [0, 1], { easing: Easing.out(Easing.ease), extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>
  );
}
