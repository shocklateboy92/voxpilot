// Mirrors resolveFileLink in frontend/src/features/files/file-links.ts.
export const fileLinkInstructions = [
  "VoxPilot opens Markdown links to local files in its file viewer. When you mention a workspace file in a reply, link it: [label](path/to/file.ts#L42).",
  "Paths may be relative to the session directory or absolute. Do not use file:// or any other URL scheme, and do not rely on bare or backticked paths; neither opens the viewer.",
  "Absolute paths must end in a file extension, otherwise they are treated as web routes; use a relative path for files like Justfile. Percent-encode spaces as %20 and # in file names as %23.",
  "Add #L<line> to jump to a source line, or #<heading-slug> to jump to a Markdown section.",
].join("\n");
