import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, staticFile, useVideoConfig } from "remotion";
import { SceneRenderConfig } from "./types";
import { TextOverlay } from "./TextOverlay";

export const SceneFinal: React.FC<SceneRenderConfig> = ({
  videoPath,
  audioPath,
  audioStartSec,
  captionStyle,
  wordTimestamps,
}) => {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {videoPath && (
        <OffthreadVideo
          src={staticFile(videoPath)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          onError={() => undefined}
        />
      )}
      {audioPath && (
        <Audio
          src={staticFile(audioPath)}
          startFrom={Math.round((audioStartSec ?? 0) * fps)}
          onError={() => undefined}
        />
      )}
      <TextOverlay
        wordTimestamps={wordTimestamps ?? []}
        captionStyle={captionStyle ?? "karaoke"}
        fps={fps}
      />
    </AbsoluteFill>
  );
};
