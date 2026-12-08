import type { SessionMessageAssistantTool as ToolPart } from "@opencode/client";
import FolderSearch from "lucide-solid/icons/folder-search";
import type { JSX } from "solid-js";
import { Disclosure, DisclosureSummary } from "../../../ui/Disclosure";
import { inputString, isActive, OutputSection, StatusIcon } from "./shared";

export function GlobTool(props: { part: ToolPart }): JSX.Element {
  const pattern = () => inputString(props.part.state, "pattern");

  const countLabel = () => {
    const s = props.part.state;
    const count = s.status === "completed" ? s.metadata?.count : undefined;
    return typeof count === "number"
      ? ` — ${count} file${count === 1 ? "" : "s"}`
      : "";
  };

  return (
    <Disclosure class="tool-block" open={isActive(props.part.state)}>
      <DisclosureSummary>
        <FolderSearch size={14} />
        <span class="min-w-0 flex-1 truncate">
          {pattern() || "glob"}
          {countLabel()}
        </span>
        <StatusIcon state={props.part.state} />
      </DisclosureSummary>
      <OutputSection state={props.part.state} />
    </Disclosure>
  );
}
