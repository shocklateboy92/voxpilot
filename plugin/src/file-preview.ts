const MIB = 1024 * 1024;

export const MAX_CODE_PREVIEW_LENGTH = 100_000;
/** Only a NUL byte within this prefix marks a file as binary. */
export const BINARY_SAMPLE_BYTES = 8_000;
/** At most three UTF-8 bytes per UTF-16 code unit, plus an optional BOM. */
export const MAX_TEXT_PREVIEW_BYTES = 3 * MAX_CODE_PREVIEW_LENGTH + 3;

export function isBinaryBytes(bytes: Uint8Array): boolean {
  return bytes.subarray(0, BINARY_SAMPLE_BYTES).includes(0);
}

export function isBinaryText(text: string): boolean {
  return text.slice(0, BINARY_SAMPLE_BYTES).includes("\0");
}
export const MAX_MARKDOWN_PREVIEW_BYTES = 5 * MIB;
export const MAX_IMAGE_PREVIEW_BYTES = 20 * MIB;
export const MAX_AUDIO_PREVIEW_BYTES = 20 * MIB;

export function formatMiB(bytes: number): string {
  return `${bytes / MIB} MiB`;
}

export function isMarkdownPath(path: string): boolean {
  return /\.(md|markdown|mdown|mkd)$/i.test(path);
}

/** Lowercase extension of the final path segment, without the dot. */
export function fileExtension(path: string): string {
  return /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? "";
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
