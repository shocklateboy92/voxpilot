import { createSignal } from "solid-js";
import { render } from "solid-js/web";
import { moveNewComposerDraft } from "../src/features/chat/create-composer-draft";
import { MessageComposer } from "../src/features/chat/MessageComposer";
import { client } from "../src/platform/connection";
import { abortSpeechJobs } from "../src/platform/speech-lifecycle";
import { fetchVocabulary } from "../src/platform/vocabulary";

export function mount() {
  const main = document.querySelector("main");
  const output = document.querySelector("output");
  if (!main || !output) throw new Error("Missing fixture elements");
  const [sessionID, setSessionID] = createSignal<string | undefined>("first");
  // Derive the directory from a sessions-like list, like the real
  // activeSession() lookup, so unrelated session updates re-evaluate it.
  const [sessions, setSessions] = createSignal([
    { id: "first", directory: "/fixture/original-project", updated: 0 },
    { id: "second", directory: "/fixture/original-project", updated: 0 },
    { id: "created", directory: "/fixture/original-project", updated: 0 },
  ]);
  const directory = () =>
    sessions().find((session) => session.id === sessionID())?.directory ??
    sessions()[0]?.directory;
  const [streaming, setStreaming] = createSignal(false);
  const [compact, setCompact] = createSignal(false);
  const [readingEnabled, setReadingEnabled] = createSignal(false);
  const readingControls = {
    get reading() {
      return compact();
    },
    expand: () => setCompact(false),
    collapse: () => setCompact(true),
  };
  document.addEventListener("reading-mode", () => {
    setReadingEnabled(true);
    setCompact(true);
  });
  document.addEventListener("composing-mode", () => {
    setReadingEnabled(true);
    setCompact(false);
  });
  document.addEventListener("start-streaming", () => setStreaming(true));
  document.addEventListener("stop-streaming", () => setStreaming(false));
  document.addEventListener("switch-session", () =>
    setSessionID(sessionID() === "first" ? "second" : "first"),
  );
  document.addEventListener("switch-backend", abortSpeechJobs);
  document.addEventListener("new-session", () => setSessionID(undefined));
  document.addEventListener("switch-project", () =>
    setSessions((previous) =>
      previous.map((session) => ({ ...session, directory: "/fixture/other-project" })),
    ),
  );
  // Replace unrelated session entries, leaving the active directory unchanged.
  document.addEventListener("touch-other-session", () =>
    setSessions((previous) =>
      previous.map((session) =>
        session.id === sessionID()
          ? session
          : { ...session, updated: session.updated + 1 },
      ),
    ),
  );
  const dispose = render(
    () =>
      MessageComposer({
        get readingControls() {
          return readingEnabled() ? readingControls : undefined;
        },
        onStop: () => setStreaming(false),
        get sessionID() {
          return sessionID();
        },
        get directory() {
          return directory();
        },
        get streaming() {
          return streaming();
        },
        readVoiceVocabulary: (directory, signal) =>
          fetchVocabulary(directory, client, signal),
        onSend: async (draft, target) => {
          if (
            target === undefined &&
            output.getAttribute("data-create-session") === "true"
          ) {
            moveNewComposerDraft("created");
            setSessionID("created");
          }
          output.textContent = draft.text;
          output.setAttribute("data-session", target ?? "new");
          output.setAttribute(
            "data-files",
            draft.files.map((file) => file.name).join(","),
          );
          output.setAttribute(
            "data-sends",
            String(Number(output.getAttribute("data-sends") ?? 0) + 1),
          );
          if (output.getAttribute("data-throw-send") === "true")
            throw new Error("Prompt admission failed");
          return output.getAttribute("data-accept") === "true";
        },
      }),
    main,
  );
  document.addEventListener("dispose-composer", dispose, { once: true });
}
