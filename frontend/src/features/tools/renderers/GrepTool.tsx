import type { SessionMessageAssistantTool as ToolPart } from "@opencode/client";
import Search from "lucide-solid/icons/search";
import type { JSX } from "solid-js";
import { Disclosure, DisclosureSummary } from "../../../ui/Disclosure";
import { inputString, isActive, OutputSection, StatusIcon } from "./shared";

export function GrepTool(props: { part: ToolPart }): JSX.Element {
  const pattern = () => inputString(props.part.state, "pattern");

  const matchesLabel = () => {
    const s = props.part.state;
    const matches = s.status === "completed" ? s.metadata?.matches : undefined;
    return typeof matches === "number"
      ? ` — ${matches} match${matches === 1 ? "" : "es"}`
      : "";
  };

  return (
    <Disclosure class="tool-block" open={isActive(props.part.state)}>
      <DisclosureSummary>
        <Search size={14} />
        <span class="min-w-0 flex-1 truncate">
          {pattern() || "grep"}
          {matchesLabel()}
        </span>
        <StatusIcon state={props.part.state} />
      </DisclosureSummary>
      <OutputSection state={props.part.state} />
    </Disclosure>
  );
}
