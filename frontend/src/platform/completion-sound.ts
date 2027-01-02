/**
 * Completion sound — a short wooden knock played when a session finishes.
 *
 * Sound: "Wooden Notification Knock" from DailySounds
 * (https://dailysounds.org/sounds/44255), free for personal and commercial
 * projects, no sign-up. Credit is optional.
 *
 * Playback uses Web Audio rather than an <audio> element: an AudioContext
 * created/resumed during a user gesture stays running, so the buffer can be
 * played seconds later when a response finishes, where an HTMLMediaElement
 * play() would be rejected by autoplay policies (notably Safari).
 */

import { createEffect, createRoot, createSignal } from "solid-js";

const STORAGE_KEY = "voxpilot-completion-sound";
const SOUND_URL = "/sounds/completion-knock.mp3";

/**
 * Whether the completion sound plays. Session-scoped: kept in sessionStorage
 * so it survives reloads within the tab (including the settings → chat
 * round trip), but every new tab starts off, so enabling always requires
 * a user gesture (the toggle itself).
 */
export const [completionSoundEnabled, setCompletionSoundEnabled] =
  createSignal(sessionStorage.getItem(STORAGE_KEY) === "on");

createRoot(() => {
  createEffect(() => {
    sessionStorage.setItem(
      STORAGE_KEY,
      completionSoundEnabled() ? "on" : "off",
    );
  });
});

let audioContext: AudioContext | undefined;
let bufferPromise: Promise<AudioBuffer> | undefined;

function ensureContext(): AudioContext {
  if (!audioContext) audioContext = new AudioContext();
  return audioContext;
}

function loadBuffer(context: AudioContext): Promise<AudioBuffer> {
  if (!bufferPromise) {
    bufferPromise = fetch(SOUND_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`Sound fetch failed: ${response.status}`);
        return response.arrayBuffer();
      })
      .then((bytes) => context.decodeAudioData(bytes));
  }
  return bufferPromise;
}

/** Create/resume the context and decode the sound during a user gesture. */
function initAudio(): void {
  const context = ensureContext();
  if (context.state === "suspended") void context.resume();
  void loadBuffer(context).catch(() => undefined);
}

document.addEventListener("pointerdown", initAudio, { once: true });
document.addEventListener("keydown", initAudio, { once: true });

export function playCompletionSound(): void {
  if (!completionSoundEnabled()) return;
  const context = ensureContext();
  void context
    .resume()
    .then(() => loadBuffer(context))
    .then((buffer) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
    })
    .catch(() => undefined);
}
