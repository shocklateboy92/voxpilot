/** VoxPilot limits, not inferred provider limits. Keep encoded requests bounded. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_MESSAGE_BYTES = 20 * 1024 * 1024;
export const MAX_ATTACHMENTS = 10;
export const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];
const HEIF_TYPES = ["image/heic", "image/heif"];
const HEIF_EXTENSION = /\.hei[cf]$/i;
export const ATTACHMENT_ACCEPT = [
  ...IMAGE_TYPES,
  ...HEIF_TYPES,
  ".heic",
  ".heif",
].join(",");

export function isPreviewableImage(mime: string): boolean {
  return IMAGE_TYPES.includes(mime);
}

export function isHeifAttachment(file: File): boolean {
  return (
    HEIF_TYPES.includes(file.type) ||
    ((!file.type || file.type === "application/octet-stream") &&
      HEIF_EXTENSION.test(file.name))
  );
}

export function attachmentFileError(file: File): string | undefined {
  if (!isPreviewableImage(file.type) && !isHeifAttachment(file))
    return `${file.name}: VoxPilot supports PNG, JPEG, WebP, GIF, HEIC, and HEIF images only.`;
  if (file.size === 0) return `${file.name}: this file is empty.`;
  if (file.size > MAX_FILE_BYTES)
    return `${file.name}: VoxPilot’s limit is 10 MiB per file.`;
}

export async function convertHeifAttachment(file: File): Promise<File> {
  const { heicTo } = await import("heic-to/csp");
  const png = await heicTo({ blob: file, type: "image/png" });
  const name = file.name.replace(HEIF_EXTENSION, "");
  return new File([png], `${name}.png`, { type: png.type });
}
