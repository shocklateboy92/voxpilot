import type { SessionMessageAssistantTool as ToolPart } from "@opencode/client";
import Pencil from "lucide-solid/icons/pencil";
import { type JSX, Show } from "solid-js";
import { Disclosure, DisclosureSummary } from "../../../ui/Disclosure";
import {
  getTitle,
  inputFilePath,
  isActive,
  OutputSection,
  StatusIcon,
  stripProjectRoot,
  ViewFileButton,
} from "./shared";

export function EditTool(props: { part: ToolPart }): JSX.Element {
  const sourcePath = () => inputFilePath(props.part.state);
  const filePath = () => {
    const title = getTitle(props.part.state);
    if (title) return title;
    const fp = sourcePath();
    return fp ? stripProjectRoot(fp) : "edit";
  };

  return (
    <Disclosure class="tool-block" open={isActive(props.part.state)}>
      <DisclosureSummary>
        <Pencil size={14} />
        <span class="min-w-0 flex-1 truncate">{filePath()}</span>
        <StatusIcon state={props.part.state} />
      </DisclosureSummary>
      <Show when={props.part.state.status === "completed"}>
        <ViewFileButton path={sourcePath()} />
      </Show>
      <OutputSection state={props.part.state} />
    </Disclosure>
  );
}
