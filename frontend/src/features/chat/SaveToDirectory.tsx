import Save from "lucide-solid/icons/save";
import { createSignal, onCleanup, Show } from "solid-js";
import { Portal } from "solid-js/web";
import { client } from "../../platform/connection";
import { Button } from "../../ui/Button";
import { FormField } from "../../ui/FormField";
import { IconButton } from "../../ui/IconButton";
import { Overlay } from "../../ui/Overlay";
import { OverlayHeader } from "../../ui/OverlayHeader";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { Textarea } from "../../ui/Textarea";
import { TextInput } from "../../ui/TextInput";

const title = "Save to working directory";
const sources = ["File", "Text"];

export function SaveToDirectory(props: {
  directory: string;
  disabled: boolean;
}) {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <IconButton
        variant="ghost"
        aria-label={title}
        title={`${title}…`}
        disabled={props.disabled}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => setOpen(true)}
      >
        <Save size={18} />
      </IconButton>
      <Show when={open()}>
        <SaveDialog
          directory={props.directory}
          onClose={() => setOpen(false)}
        />
      </Show>
    </>
  );
}

function SaveDialog(props: { directory: string; onClose: () => void }) {
  const [source, setSource] = createSignal("File");
  const [file, setFile] = createSignal<File>();
  const [text, setText] = createSignal("");
  const [filename, setFilename] = createSignal("");
  const [saving, setSaving] = createSignal(false);
  const [savedPath, setSavedPath] = createSignal<string>();
  const [copied, setCopied] = createSignal(false);
  const controller = new AbortController();
  onCleanup(() => controller.abort());

  const filenameError = () => {
    const name = filename().trim();
    if (name && (name === "." || name === ".." || /[\\/:\p{Cc}]/u.test(name)))
      return "Enter a filename without directory components.";
  };
  const canSave = () =>
    !saving() &&
    filename().trim() &&
    !filenameError() &&
    (source() === "File" ? file() : text());

  async function writeFile(name: string) {
    const selected = source() === "File" ? file() : undefined;
    const payload = selected
      ? new Uint8Array(await selected.arrayBuffer())
      : new TextEncoder().encode(text());
    controller.signal.throwIfAborted();
    return client.experimental.file.write(
      { location: { directory: props.directory }, path: name, payload },
      { signal: controller.signal },
    );
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!canSave()) return;
    setSaving(true);
    try {
      const result = await writeFile(filename().trim()).catch(() => {
        // Avoid surfacing request or response details for a file write.
        if (!controller.signal.aborted)
          throw new Error("Could not save the file to the working directory.");
      });
      if (result && !controller.signal.aborted) {
        setFile(undefined);
        setText("");
        setSavedPath(result.data.path);
      }
    } finally {
      setSaving(false);
    }
  }

  async function copyPath() {
    const path = savedPath();
    if (!path) return;
    await navigator.clipboard.writeText(path);
    setCopied(true);
  }

  return (
    <Portal>
      <Overlay label={title} onClose={props.onClose}>
        <OverlayHeader title={title} onClose={props.onClose} />
        <div class="min-h-0 overflow-y-auto p-4">
          <Show
            when={savedPath()}
            fallback={
              <form class="flex flex-col gap-3" onSubmit={save}>
                <div>
                  <p class="m-0 text-sm text-muted">Destination directory</p>
                  <p class="m-0 font-mono text-sm wrap-anywhere">
                    {props.directory}
                  </p>
                </div>
                <div>
                  <SegmentedControl
                    label="Save from"
                    options={sources}
                    value={source()}
                    optionValue={(option) => option}
                    optionLabel={(option) => option}
                    onChange={setSource}
                    disabled={saving()}
                  />
                </div>
                <div classList={{ hidden: source() !== "File" }}>
                  <FormField label="Choose file">
                    {(attributes) => (
                      <TextInput
                        {...attributes}
                        type="file"
                        disabled={saving()}
                        onChange={(event) => {
                          const selected = event.currentTarget.files?.[0];
                          setFile(selected);
                          if (selected) setFilename(selected.name);
                        }}
                      />
                    )}
                  </FormField>
                </div>
                <Show when={source() === "Text"}>
                  <FormField label="Text to save">
                    {(attributes) => (
                      <Textarea
                        {...attributes}
                        rows={4}
                        autocomplete="off"
                        spellcheck={false}
                        disabled={saving()}
                        value={text()}
                        onInput={(event) => setText(event.currentTarget.value)}
                      />
                    )}
                  </FormField>
                </Show>
                <FormField label="Filename" error={filenameError()}>
                  {(attributes) => (
                    <TextInput
                      {...attributes}
                      mono
                      autocomplete="off"
                      spellcheck={false}
                      disabled={saving()}
                      value={filename()}
                      onInput={(event) =>
                        setFilename(event.currentTarget.value)
                      }
                    />
                  )}
                </FormField>
                <Button type="submit" variant="primary" disabled={!canSave()}>
                  {saving() ? "Saving…" : "Save file"}
                </Button>
              </form>
            }
          >
            {(path) => (
              <div class="flex flex-col gap-3">
                <p role="status" class="m-0 text-sm">
                  File saved: <code class="wrap-anywhere">{path()}</code>
                </p>
                <div class="flex flex-wrap justify-end gap-2">
                  <Button onClick={props.onClose}>Done</Button>
                  <Button variant="primary" onClick={copyPath}>
                    {copied() ? "Path copied" : "Copy path"}
                  </Button>
                </div>
              </div>
            )}
          </Show>
        </div>
      </Overlay>
    </Portal>
  );
}
