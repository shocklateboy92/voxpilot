import type { SessionMessageAssistantTool as ToolPart } from "@opencode/client";
import FileText from "lucide-solid/icons/file-text";
import type { JSX } from "solid-js";
import { Show } from "solid-js";
import { Disclosure, DisclosureSummary } from "../../../ui/Disclosure";
import {
  getOutput,
  getTitle,
  inputFilePath,
  isActive,
  OutputSection,
  StatusIcon,
  stripProjectRoot,
  ViewFileButton,
} from "./shared";

export function ReadTool(props: { part: ToolPart }): JSX.Element {
  const sourcePath = () => inputFilePath(props.part.state);
  const filePath = () => {
    const title = getTitle(props.part.state);
    if (title) return title;
    const fp = sourcePath();
    return fp ? stripProjectRoot(fp) : "read";
  };

  // OpenCode reports directory listings only in the tool's text output.
  const isDirectory = () =>
    getOutput(props.part.state)?.startsWith("Read directory ") === true;

  const range = () => {
    const state = props.part.state;
    if (state.status === "streaming") return "";
    const offset = state.input.offset;
    const limit = state.input.limit;
    if (typeof offset === "number") {
      const end = typeof limit === "number" ? offset + limit - 1 : "…";
      return `:${offset}-${end}`;
    }
    return "";
  };

  return (
    <Disclosure class="tool-block" open={isActive(props.part.state)}>
      <DisclosureSummary>
        <FileText size={14} />
        <span class="min-w-0 flex-1 truncate">
          {filePath()}
          {range()}
        </span>
        <StatusIcon state={props.part.state} />
      </DisclosureSummary>
      <Show when={!isDirectory()}>
        <ViewFileButton path={sourcePath()} />
      </Show>
      <OutputSection state={props.part.state} />
    </Disclosure>
  );
}
