import { createSignal, onCleanup, Show, untrack } from "solid-js";

export const AUDIO_DECODE_ERROR = "This browser couldn’t play the audio.";

export function AudioPreview(props: { blob: Blob; path: string }) {
  // The viewer keys this component to each read, including refreshes.
  const url = URL.createObjectURL(untrack(() => props.blob));
  onCleanup(() => URL.revokeObjectURL(url));
  const [failed, setFailed] = createSignal(false);
  const name = () => props.path.split("/").at(-1) || "Audio preview";
  return (
    <figure class="p-3">
      <p class="mb-2 truncate font-mono text-xs text-muted" title={name()}>
        {name()}
      </p>
      <Show
        when={!failed()}
        fallback={
          <p role="alert" class="p-4 text-error">
            {AUDIO_DECODE_ERROR}
          </p>
        }
      >
        {/* biome-ignore lint/a11y/useMediaCaption: arbitrary user audio files have no caption track */}
        <audio
          class="w-full max-w-[66rem]"
          src={url}
          controls
          preload="auto"
          aria-label={name()}
          onError={() => setFailed(true)}
        />
      </Show>
    </figure>
  );
}
