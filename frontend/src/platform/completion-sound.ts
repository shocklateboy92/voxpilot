/**
 * Completion sound — a short wooden knock played when a session finishes.
 *
 * Sound: "Wooden Notification Knock" from DailySounds
 * (https://dailysounds.org/sounds/44255), free for personal and commercial
 * projects, no sign-up. Credit is optional.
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

let audio: HTMLAudioElement | undefined;

/** Create (and preload) the element on first use. */
function ensureAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(SOUND_URL);
    audio.preload = "auto";
    audio.load();
  }
  return audio;
}

export function playCompletionSound(): void {
  if (!completionSoundEnabled()) return;
  const element = ensureAudio();
  element.currentTime = 0;
  // Autoplay policies can reject playback before any user gesture; that is
  // expected and silent rather than an error worth surfacing.
  void element.play().catch(() => undefined);
}
