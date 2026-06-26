import React from "react";
import {
  Easing,
  interpolate,
  interpolateColors,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * Motion language (Gap Finder theme): exponential ease-out, never bounce/elastic.
 * expo.out ≈ Easing.out(Easing.exp).
 */
const EXPO_OUT = Easing.out(Easing.exp);

/**
 * TextOverlay — word-by-word animated captions for TikTok/Reels/Shorts.
 *
 * Two styles:
 *   • "karaoke" — the whole line sits near the bottom; the word currently being
 *     spoken is highlighted (colour + slight scale-up).
 *   • "pop"     — one word at a time pops in at the centre of the screen.
 *
 * Driven entirely by Remotion primitives (useCurrentFrame / useVideoConfig /
 * interpolate / interpolateColors) — no external animation libraries.
 *
 * Word timing comes from speech-to-text alignment (e.g. Whisper word-level
 * timestamps). Both Thai and English are supported; the default font stack is
 * readable for both.
 */

/* ────────────────────────────────────────────────────────────────────────────
 * Types
 * ────────────────────────────────────────────────────────────────────────── */

/** A single word with its spoken time window (seconds). */
export interface WordTimestamp {
  word: string;
  start: number; // seconds
  end: number; // seconds
}

export type CaptionStyle = "karaoke" | "pop";

/**
 * Visual theme. Everything is optional — override only what you need. Defaults
 * (DEFAULT_THEME below) are tuned for a 1080×1920 vertical canvas.
 */
export interface CaptionTheme {
  fontFamily: string;
  fontWeight: number;
  /** Resting colour of inactive / not-yet-spoken words. */
  baseColor: string;
  /** Highlight colour of the word being spoken (brand colour goes here). */
  highlightColor: string;
  /** Stroke (outline) colour drawn around glyphs for readability on any video. */
  strokeColor: string;
  /** Stroke thickness in px. */
  strokeWidth: number;
  /** Karaoke font size (px) — many words on screen, so smaller. */
  karaokeFontSize: number;
  /** Pop font size (px) — single word, so larger. */
  popFontSize: number;
  /** Karaoke distance from the bottom of the frame (px).
   *  When omitted, defaults to 15% of the frame height — so the line sits in the
   *  same relative spot for both 9:16 (portrait) and 16:9 (landscape). */
  karaokeBottom?: number;
  /** Max words shown together on one karaoke line. */
  maxWordsPerLine: number;
  /** How big the active word grows (1 = no growth). */
  activeScale: number;
  /** Highlight transition duration in seconds (0.1–0.15 feels good). */
  transitionSec: number;
  /** Pop scale-in / fade-in duration in seconds. */
  popInSec: number;
}

export interface TextOverlayProps {
  /** Word-level timestamps for the whole clip (or scene). */
  wordTimestamps: WordTimestamp[];
  /** Which caption style to render. */
  captionStyle: CaptionStyle;
  /** Frames per second — used to convert the current frame to seconds. */
  fps?: number;
  /** Optional per-render style overrides. */
  theme?: Partial<CaptionTheme>;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Style constants — tweak here (or pass `theme`) to rebrand without touching JSX
 * ────────────────────────────────────────────────────────────────────────── */

export const DEFAULT_THEME: CaptionTheme = {
  // ONE family everywhere (Gap Finder): Noto Sans Thai — readable for TH + EN.
  fontFamily: '"Noto Sans Thai", system-ui, -apple-system, sans-serif',
  fontWeight: 800,
  baseColor: "#ffffff", // inactive words stay white for max contrast on any video
  // Active word = committed cobalt accent. Brighter dark-mode token so it reads
  // on a dark/busy video surface: oklch(0.68 0.155 262). No green anywhere.
  highlightColor: "#5c84e8",
  // Outline is brand-tinted near-black (oklch(0.165 0.018 262)), never pure black.
  strokeColor: "#1a1e29",
  strokeWidth: 8,
  // Video captions live outside the app's 10–34px UI scale; sized for mobile reach.
  karaokeFontSize: 48,
  popFontSize: 86,
  // karaokeBottom omitted → resolved to 15% of frame height (works for 9:16 & 16:9).
  maxWordsPerLine: 6,
  activeScale: 1.12,
  transitionSec: 0.12,
  popInSec: 0.15,
};

/** Layered text-shadow that fakes a thick, even outline (text-stroke alone can
 *  look thin at the corners). Combined with -webkit-text-stroke for crispness. */
function strokeStyle(color: string, w: number): React.CSSProperties {
  const s = `${w}px`;
  return {
    WebkitTextStroke: `${w}px ${color}`,
    paintOrder: "stroke fill",
    textShadow: [
      `0 0 ${w}px ${color}`,
      `${s} ${s} 0 ${color}`,
      `-${s} ${s} 0 ${color}`,
      `${s} -${s} 0 ${color}`,
      `-${s} -${s} 0 ${color}`,
      `0 4px 12px rgba(0,0,0,0.45)`,
    ].join(", "),
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * Karaoke — full line, highlight the active word
 * ────────────────────────────────────────────────────────────────────────── */

/** Split the flat word list into fixed-size lines so we never overflow width. */
function chunkIntoLines(words: WordTimestamp[], perLine: number): WordTimestamp[][] {
  const lines: WordTimestamp[][] = [];
  for (let i = 0; i < words.length; i += perLine) {
    lines.push(words.slice(i, i + perLine));
  }
  return lines;
}

const KaraokeCaption: React.FC<{
  words: WordTimestamp[];
  currentTime: number;
  theme: CaptionTheme;
  frameHeight: number;
}> = ({ words, currentTime, theme, frameHeight }) => {
  const lines = chunkIntoLines(words, theme.maxWordsPerLine);
  // Sit ~15% from the bottom regardless of aspect ratio unless explicitly themed.
  const bottom = theme.karaokeBottom ?? Math.round(frameHeight * 0.15);

  // Pick the line that owns the current moment: the last line whose first word
  // has already started. Falls back to the first line before anything is spoken.
  let activeLine = lines[0] ?? [];
  for (const line of lines) {
    if (currentTime >= line[0].start) activeLine = line;
  }
  if (!activeLine.length) return null;

  // Hide captions entirely in the gap before the first word / after the last.
  const firstStart = words[0].start;
  const lastEnd = words[words.length - 1].end;
  if (currentTime < firstStart - 0.2 || currentTime > lastEnd + 0.6) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "flex-end",
        gap: "0.32em",
        padding: "0 64px",
        fontFamily: theme.fontFamily,
        fontWeight: theme.fontWeight,
        fontSize: theme.karaokeFontSize,
        fontVariantNumeric: "tabular-nums", // figures stay aligned (tnum)
        lineHeight: 1.25,
        textAlign: "center",
      }}
    >
      {activeLine.map((w, i) => {
        const isActive = currentTime >= w.start && currentTime <= w.end;

        // Smooth highlight ramp — eases colour + scale up over `transitionSec`
        // as the word starts, instead of snapping on a single frame.
        const ramp = interpolate(
          currentTime,
          [w.start - theme.transitionSec, w.start, w.end, w.end + theme.transitionSec],
          [0, 1, 1, 0],
          { easing: EXPO_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        );

        const color = interpolateColors(ramp, [0, 1], [theme.baseColor, theme.highlightColor]);
        const scale = interpolate(ramp, [0, 1], [1, theme.activeScale]);

        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              color,
              transform: `scale(${scale})`,
              transformOrigin: "center bottom",
              ...strokeStyle(theme.strokeColor, theme.strokeWidth),
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
 * Pop — one word at a time, scale-in + fade-in at centre
 * ────────────────────────────────────────────────────────────────────────── */

const PopCaption: React.FC<{
  words: WordTimestamp[];
  currentTime: number;
  theme: CaptionTheme;
}> = ({ words, currentTime, theme }) => {
  // The active word is the one whose [start, end] contains the current moment.
  const active = words.find((w) => currentTime >= w.start && currentTime <= w.end);
  if (!active) return null;

  // Animate the first `popInSec` of the word: scale 0.5 → 1 and opacity 0 → 1.
  const t = currentTime - active.start;
  const scale = interpolate(t, [0, theme.popInSec], [0.5, 1], {
    easing: EXPO_OUT, // exponential ease-out — snappy in, never bounce
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = interpolate(t, [0, theme.popInSec], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 64px",
      }}
    >
      <span
        style={{
          fontFamily: theme.fontFamily,
          fontWeight: theme.fontWeight,
          fontSize: theme.popFontSize,
          fontVariantNumeric: "tabular-nums", // figures stay aligned (tnum)
          color: theme.highlightColor,
          opacity,
          transform: `scale(${scale})`,
          textAlign: "center",
          ...strokeStyle(theme.strokeColor, theme.strokeWidth),
        }}
      >
        {active.word}
      </span>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
 * TextOverlay — entry point; converts frame → seconds and switches style
 * ────────────────────────────────────────────────────────────────────────── */

export const TextOverlay: React.FC<TextOverlayProps> = ({
  wordTimestamps,
  captionStyle,
  fps: fpsProp,
  theme: themeOverride,
}) => {
  const frame = useCurrentFrame();
  const config = useVideoConfig();
  const fps = fpsProp ?? config.fps;

  // Current playback time in seconds — the single source of truth both styles read.
  const currentTime = frame / fps;

  const theme: CaptionTheme = { ...DEFAULT_THEME, ...themeOverride };

  if (!wordTimestamps || wordTimestamps.length === 0) return null;

  return captionStyle === "pop" ? (
    <PopCaption words={wordTimestamps} currentTime={currentTime} theme={theme} />
  ) : (
    <KaraokeCaption
      words={wordTimestamps}
      currentTime={currentTime}
      theme={theme}
      frameHeight={config.height}
    />
  );
};

export default TextOverlay;

/* ────────────────────────────────────────────────────────────────────────────
 * Usage example
 * ────────────────────────────────────────────────────────────────────────────
 *
 * import { AbsoluteFill, Composition, Sequence } from "remotion";
 * import { TextOverlay, WordTimestamp } from "./TextOverlay";
 *
 * const words: WordTimestamp[] = [
 *   { word: "ใน",    start: 0.0, end: 0.3 },
 *   { word: "เมือง", start: 0.3, end: 0.6 },
 *   { word: "ที่",   start: 0.6, end: 0.8 },
 * ];
 *
 * // Inside a <Composition> component (1080×1920 @ 30fps):
 * <AbsoluteFill>
 *   <Sequence from={0}>
 *     <TextOverlay
 *       wordTimestamps={words}
 *       captionStyle="karaoke"          // or "pop"
 *       fps={30}
 *       theme={{ highlightColor: "#2ea0b8" }}  // optional override (cyan-teal secondary)
 *     />
 *   </Sequence>
 * </AbsoluteFill>
 */
