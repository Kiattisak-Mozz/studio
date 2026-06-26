import { CaptionStyle, WordTimestamp } from "./TextOverlay";

export type { CaptionStyle, WordTimestamp };

export type SceneRenderConfig = {
  videoPath: string;
  audioPath: string;
  audioStartSec: number;
  durationSec: number;
  fps: number;
  width: number;
  height: number;
  /** Word-by-word caption style. */
  captionStyle: CaptionStyle;
  /** Word-level timestamps (from speech alignment) driving the caption. */
  wordTimestamps: WordTimestamp[];
}
