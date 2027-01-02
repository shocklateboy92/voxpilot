import { fetchPreviewFile } from "../../platform/connection";
import { fileReadRequest } from "./file-state";

export interface PreviewBlobInfo {
  mime: string;
  size: number;
}

/** Download exactly the plugin-approved bytes, so a changed file never leaks in. */
export async function readPreviewBlob(
  path: string,
  info: PreviewBlobInfo,
  signal: AbortSignal,
  label: string,
): Promise<Blob> {
  const response = await fetchPreviewFile(
    fileReadRequest({ path }),
    info.size,
    signal,
  );
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(
      `Unable to download this ${label}. Try refreshing the file.`,
    );
  }

  const changed = () =>
    new Error(`This ${label} changed while loading. Try refreshing the file.`);
  const length = response.headers.get("content-length");
  const range = response.headers.get("content-range");
  if (
    (length !== null && Number(length) !== info.size) ||
    (range !== null && range !== `bytes 0-${info.size - 1}/${info.size}`)
  ) {
    await response.body.cancel();
    throw changed();
  }

  // The file may have grown since the plugin inspected it, and older hosts may
  // ignore Range. Never buffer more than the plugin approved.
  const reader = response.body.getReader();
  const bytes = new Uint8Array(info.size);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > info.size) throw changed();
      bytes.set(value, offset);
      offset += value.byteLength;
    }
  } finally {
    await reader.cancel();
  }
  if (offset !== info.size) throw changed();
  return new Blob([bytes], { type: info.mime });
}
