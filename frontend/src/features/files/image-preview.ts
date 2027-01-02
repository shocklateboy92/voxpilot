import type { ImagePreviewInfo } from "@plugin/rpc";
import { rpc } from "../../platform/rpc";
import { readPreviewBlob } from "./preview-blob";

export async function readImageBlob(
  path: string,
  info: ImagePreviewInfo,
  signal: AbortSignal,
): Promise<Blob> {
  return readPreviewBlob(path, info, signal, "image");
}

export async function readEmbeddedImage(path: string, signal: AbortSignal) {
  const result = await rpc.readFilePreview(
    { path, imageOnly: true },
    { signal },
  );
  if ("image" in result) return readImageBlob(path, result.image, signal);
  throw new Error("error" in result ? result.error : "This is not an image.");
}
