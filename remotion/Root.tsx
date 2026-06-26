import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { SceneFinal } from "./SceneFinal";
import { SceneRenderConfig, WordTimestamp } from "./types";
import { TextOverlay, CaptionStyle } from "./TextOverlay";

const SAMPLE_WORDS: WordTimestamp[] = [
  { word: "ใน", start: 0.0, end: 0.3 },
  { word: "เมือง", start: 0.3, end: 0.7 },
  { word: "ที่", start: 0.7, end: 0.9 },
  { word: "ทุกคน", start: 0.9, end: 1.4 },
  { word: "มอง", start: 1.4, end: 1.8 },
  { word: "หา", start: 1.8, end: 2.2 },
  { word: "สิ่ง", start: 2.2, end: 2.6 },
  { word: "ที่ดี", start: 2.6, end: 3.2 },
];

const DEFAULT_PROPS: SceneRenderConfig = {
  videoPath: "",
  audioPath: "",
  audioStartSec: 0.3,
  durationSec: 5,
  fps: 30,
  width: 1080,
  height: 1920,
  captionStyle: "karaoke",
  wordTimestamps: SAMPLE_WORDS,
};

type CaptionPreviewProps = { captionStyle: CaptionStyle; wordTimestamps: WordTimestamp[] };

const CaptionPreview: React.FC<CaptionPreviewProps> = ({ captionStyle, wordTimestamps }) => (
  <AbsoluteFill
    style={{
      // Gap Finder dark surface: cobalt-tinted near-black, depth via lightness
      // steps (never pure black, no green).
      background: "linear-gradient(160deg, oklch(0.2 0.02 262), oklch(0.145 0.016 262))",
    }}
  >
    <TextOverlay wordTimestamps={wordTimestamps} captionStyle={captionStyle} fps={30} />
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SceneFinal"
        component={SceneFinal as React.ComponentType<SceneRenderConfig>}
        defaultProps={DEFAULT_PROPS}
        durationInFrames={150}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={async ({ props }) => ({
          durationInFrames: Math.round((props.durationSec ?? 5) * (props.fps ?? 30)),
          fps: props.fps ?? 30,
          width: props.width ?? 1080,
          height: props.height ?? 1920,
        })}
      />
      <Composition
        id="CaptionKaraoke"
        component={CaptionPreview as React.ComponentType<CaptionPreviewProps>}
        defaultProps={{ captionStyle: "karaoke", wordTimestamps: SAMPLE_WORDS }}
        durationInFrames={120}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="CaptionPop"
        component={CaptionPreview as React.ComponentType<CaptionPreviewProps>}
        defaultProps={{ captionStyle: "pop", wordTimestamps: SAMPLE_WORDS }}
        durationInFrames={120}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
