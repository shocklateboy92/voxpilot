import type { AudioPreviewInfo } from "@plugin/rpc";
import { readPreviewBlob } from "./preview-blob";

export async function readAudioBlob(
  path: string,
  info: AudioPreviewInfo,
  signal: AbortSignal,
): Promise<Blob> {
  return readPreviewBlob(path, info, signal, "audio");
}
