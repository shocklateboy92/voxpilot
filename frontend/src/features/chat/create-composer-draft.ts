import { batch, createSignal } from "solid-js";
import {
  formatViewerContext,
  type PromptDraft,
  type ViewerContext,
  type ViewerSelection,
} from "../../platform/prompt-files";
import {
  attachmentFileError,
  convertHeifAttachment,
  isHeifAttachment,
  MAX_ATTACHMENTS,
  MAX_MESSAGE_BYTES,
} from "./attachments/attachment-policy";
import type { VoiceTake } from "./create-voice-take";

export interface DraftAttachment {
  id: string;
  file: File;
  previewUrl: string;
}

export interface DraftReference {
  number: number;
  text: string;
}

export interface DraftRecording {
  blob: Blob;
  duration: number;
  voice: VoiceTake;
}

function createComposerDraft() {
  const [text, updateText] = createSignal("");
  const [attachments, setAttachments] = createSignal<DraftAttachment[]>([]);
  const [errors, setErrors] = createSignal<string[]>([]);
  const [convertingAttachments, setConvertingAttachments] = createSignal(false);
  const [sending, setSending] = createSignal(false);
  const [references, setReferences] = createSignal<DraftReference[]>([]);
  const [recording, updateRecording] = createSignal<DraftRecording>();
  const [selection, setSelection] = createSignal<ViewerSelection>();
  let nextReferenceNumber = 1;
  let textRevision = 0;
  // IDs are draft-local and never sent to the server. Avoid secure-context-only
  // APIs such as crypto.randomUUID(), since LAN development also uses HTTP.
  let nextAttachmentID = 0;
  let pendingAttachments: Promise<void> | undefined;
  let disposed = false;

  function setText(value: string) {
    textRevision += 1;
    updateText(value);
  }

  function addFiles(files: readonly File[]) {
    if (disposed || sending() || convertingAttachments()) return;
    const task = prepareFiles(files);
    if (convertingAttachments()) pendingAttachments = task;
    return task;
  }

  async function prepareFiles(files: readonly File[]) {
    const accepted: File[] = [];
    const rejected: string[] = [];
    try {
      for (const original of files) {
        if (disposed) return;
        const error = attachmentFileError(original);
        if (error) {
          rejected.push(error);
          continue;
        }
        if (attachments().length + accepted.length >= MAX_ATTACHMENTS) {
          rejected.push(
            `${original.name}: VoxPilot’s limit is 10 attachments per message.`,
          );
          continue;
        }
        let file = original;
        if (isHeifAttachment(original)) {
          setConvertingAttachments(true);
          try {
            file = await convertHeifAttachment(original);
          } catch {
            rejected.push(
              `${original.name}: Could not convert this HEIC or HEIF image to PNG.`,
            );
            continue;
          }
          const conversionError = attachmentFileError(file);
          if (conversionError) {
            rejected.push(conversionError);
            continue;
          }
        }
        const totalBytes =
          attachments().reduce((total, entry) => total + entry.file.size, 0) +
          accepted.reduce((total, entry) => total + entry.size, file.size);
        if (totalBytes > MAX_MESSAGE_BYTES) {
          rejected.push(
            `${file.name}: VoxPilot’s total attachment limit is 20 MiB per message.`,
          );
          continue;
        }
        accepted.push(file);
      }
      if (disposed) return;
      const added = accepted.map((file) => ({
        id: String(nextAttachmentID++),
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      batch(() => {
        setAttachments((entries) => [...entries, ...added]);
        setErrors(rejected);
      });
    } finally {
      pendingAttachments = undefined;
      setConvertingAttachments(false);
    }
  }

  function removeAttachment(id: string) {
    const removed = attachments().find((entry) => entry.id === id);
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    setAttachments((entries) => entries.filter((entry) => entry.id !== id));
    setErrors([]);
  }

  function addReference(text: string) {
    if (sending() || !text.trim()) return;
    setReferences((entries) => [
      ...entries,
      { number: nextReferenceNumber++, text },
    ]);
  }

  function removeReference(number: number) {
    setReferences((entries) =>
      entries.filter((entry) => entry.number !== number),
    );
  }

  function setRecording(value: DraftRecording | undefined) {
    const previous = recording();
    previous?.voice.cancel();
    updateRecording(value);
    return recording();
  }

  function snapshot() {
    return {
      text: text(),
      textRevision,
      attachments: [...attachments()],
      references: [...references()],
      selection: selection(),
    };
  }

  function consume(submitted: ReturnType<typeof snapshot>) {
    batch(() => {
      if (submitted.textRevision === textRevision) setText("");
      for (const entry of submitted.attachments) removeAttachment(entry.id);
      for (const entry of submitted.references) removeReference(entry.number);
      if (references().length === 0) nextReferenceNumber = 1;
      if (selection() === submitted.selection) setSelection(undefined);
    });
  }

  function dispose() {
    disposed = true;
    for (const entry of attachments()) URL.revokeObjectURL(entry.previewUrl);
    setAttachments([]);
    setReferences([]);
    setSelection(undefined);
    setRecording(undefined);
  }

  return {
    text,
    setText,
    attachments,
    errors,
    sending,
    setSending,
    convertingAttachments,
    pendingAttachments: () => pendingAttachments,
    addFiles,
    removeAttachment,
    references,
    addReference,
    removeReference,
    recording,
    setRecording,
    selection,
    setSelection,
    snapshot,
    consume,
    dispose,
  };
}

export type ComposerDraft = ReturnType<typeof createComposerDraft>;

export function composerPrompt(
  snapshot: ReturnType<ComposerDraft["snapshot"]>,
  text = snapshot.text,
  viewer?: ViewerContext,
): PromptDraft {
  return {
    text: [
      text,
      ...snapshot.references.map(
        (entry) => `Pasted item ${entry.number}:\n${entry.text}`,
      ),
      formatViewerContext(viewer, snapshot.selection),
    ]
      .filter(Boolean)
      .join("\n\n"),
    files: snapshot.attachments.map((entry) => entry.file),
  };
}

// Drafts outlive composer mounts and are isolated by session. Browser Files stay
// in memory only; never serialize them or their object URLs into localStorage.
const drafts = new Map<string | undefined, ComposerDraft>();

export function composerDraft(sessionID: string | undefined): ComposerDraft {
  const existing = drafts.get(sessionID);
  if (existing) return existing;
  const draft = createComposerDraft();
  drafts.set(sessionID, draft);
  return draft;
}

/** Preserve ownership across the new-chat → created-session navigation. */
export function moveNewComposerDraft(sessionID: string) {
  const draft = composerDraft(undefined);
  drafts.set(sessionID, draft);
  drafts.delete(undefined);
}

export function discardComposerDraft(sessionID: string) {
  drafts.get(sessionID)?.dispose();
  drafts.delete(sessionID);
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    for (const draft of drafts.values()) draft.dispose();
    drafts.clear();
  });
}
