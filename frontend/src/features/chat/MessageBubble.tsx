/**
 * Renders a message — both completed history and in-progress streaming.
 *
 * A message is considered "streaming" when it is an assistant message
 * whose `time.completed` is not yet set.
 */

import type { SessionMessageInfo } from "@opencode/client";
import { For, Match, Show, Switch } from "solid-js";
import { activeSession } from "../../app/navigation";
import { appLocation, resolveViewerLink } from "../../app/routing";
import { store } from "../../app/store";
import { serverUrl } from "../../platform/connection";
import { configuredServer } from "../../platform/connection-config";
import { Badge } from "../../ui/Badge";
import { Disclosure, DisclosureSummary } from "../../ui/Disclosure";
import { MarkdownView } from "../../ui/MarkdownView";
import { openReviewCitation } from "../review/review-citation";
import { backgroundCompletion } from "../tools/background-tools";
import { ToolCallRenderer } from "../tools/ToolCallRenderer";
import { MessageAttachments } from "./attachments/MessageAttachments";
import { formatVariantLabel, resolveModelName } from "./model-utils";
import { ShellMessage } from "./ShellMessage";

interface Props {
  msg: SessionMessageInfo;
}

export function MessageBubble(props: Props) {
  const fileLinkContext = () => {
    const session = activeSession();
    if (!session) return undefined;
    return {
      request: { location: session.location, path: "" },
      sessionID: session.id,
      serverUrl,
      serverId: configuredServer?.id,
      appUrl: new URL(appLocation()?.pathname ?? "/", window.location.origin)
        .href,
    };
  };
  function resolveLink(href: string) {
    const context = fileLinkContext();
    if (!context) return undefined;
    return resolveViewerLink(href, context, { fromChat: true });
  }
  const textContent = (msg: SessionMessageInfo) => {
    if (
      msg.type === "user" ||
      msg.type === "synthetic" ||
      msg.type === "system" ||
      msg.type === "skill"
    )
      return msg.text;
    if (msg.type !== "assistant") return "";
    return msg.content
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join("");
  };

  const noticeTitle = () => {
    const msg = props.msg;
    if (msg.type === "system" && msg.metadata?.notice === "instructions") {
      return msg.description?.trim() || "Instructions updated";
    }
    if (msg.type !== "synthetic") return undefined;
    if (msg.metadata?.notice === "restart") {
      return msg.description?.trim() || "Continuing after restart";
    }
    const instruction = msg.metadata?.instruction;
    if (
      instruction &&
      typeof instruction === "object" &&
      "paths" in instruction &&
      Array.isArray(instruction.paths)
    ) {
      return msg.description?.trim() || "Instructions loaded";
    }
  };

  const toolParts = () =>
    props.msg.type === "assistant"
      ? props.msg.content.filter((part) => part.type === "tool")
      : [];

  const role = () => props.msg.type;

  const bubbleContent = () => {
    const msg = props.msg;
    const text = textContent(msg);
    const files = msg.type === "user" ? msg.files : undefined;
    const attachments = files?.length ? files : undefined;
    if (
      text ||
      attachments ||
      msg.type === "assistant" ||
      msg.type === "shell"
    ) {
      return { text, attachments };
    }
  };

  /** The agent name that produced this assistant message, if available. */
  const agentName = () => {
    const info = props.msg;
    if (info.type !== "assistant") return undefined;
    return info.agent;
  };

  /** Resolve the agent's configured color (from the SDK), if available. */
  const agentColor = () => {
    const name = agentName();
    if (!name) return undefined;
    return store.agents.find((a) => a.id === name)?.color;
  };

  /** The model ID that produced this assistant message, if available. */
  const modelID = () => {
    const info = props.msg;
    if (info.type !== "assistant") return undefined;
    return info.model.id;
  };

  /** The provider ID for this assistant message, if available. */
  const providerID = () => {
    const info = props.msg;
    if (info.type !== "assistant") return undefined;
    return info.model.providerID;
  };

  /** Resolved display name for the model (falls back to raw modelID). */
  const modelDisplayName = () => {
    const pid = providerID();
    const mid = modelID();
    if (!pid || !mid) return mid;
    return resolveModelName(pid, mid);
  };

  /** The selected model variant/thinking level, if available. */
  const modelVariant = () => {
    const info = props.msg;
    if (info.type !== "assistant") return undefined;
    return info.model.variant;
  };

  /** Whether this message is still being streamed (assistant, not yet completed). */
  const isInProgress = () => {
    const info = props.msg;
    if (info.type !== "assistant") return false;
    return info.time.completed === undefined;
  };

  return (
    <Switch>
      <Match when={backgroundCompletion(props.msg)}>{null}</Match>
      <Match when={noticeTitle()}>
        {(title) => (
          <Disclosure>
            <DisclosureSummary>
              <span class="min-w-0 truncate">{title()}</span>
            </DisclosureSummary>
            <Show when={textContent(props.msg)}>
              {(text) => (
                <div class="border-t border-border px-3 py-2 wrap-break-word">
                  <MarkdownView
                    text={text()}
                    resolveLink={resolveLink}
                    onLinkClick={openReviewCitation}
                  />
                </div>
              )}
            </Show>
          </Disclosure>
        )}
      </Match>
      <Match when={bubbleContent()}>
        {(content) => (
          <div
            class="message min-w-0 rounded-lg py-2.5 text-[0.9rem] wrap-break-word whitespace-pre-wrap"
            classList={{
              user: role() === "user",
              assistant: role() !== "user",
              streaming: isInProgress() && Boolean(content().text),
              "max-w-[80%] self-end bg-user-msg px-3": role() === "user",
              "self-stretch": role() !== "user",
              "after:ml-px after:animate-blink after:text-accent after:content-['▊']":
                isInProgress() && Boolean(content().text),
            }}
          >
            <Show
              when={
                role() === "assistant" &&
                (agentName() || modelID() || modelVariant())
              }
            >
              <div class="mb-1 flex items-center gap-1.5">
                <Show when={agentName()}>
                  <Badge
                    mono
                    class="font-semibold tracking-wide capitalize"
                    style={
                      agentColor()
                        ? {
                            background: `${agentColor()}20`,
                            color: agentColor(),
                            border: `1px solid ${agentColor()}40`,
                          }
                        : undefined
                    }
                  >
                    {store.agents.find((agent) => agent.id === agentName())
                      ?.name ?? agentName()}
                  </Badge>
                </Show>
                <Show when={modelID()}>
                  <span class="model-badge font-mono text-[0.6rem] text-muted opacity-70">
                    {modelDisplayName()}
                    <Show when={modelVariant()}>
                      {(variant) => (
                        <>{` · ${formatVariantLabel(variant())}`}</>
                      )}
                    </Show>
                  </span>
                </Show>
              </div>
            </Show>
            <Show when={content().text}>
              {(text) => (
                <Show
                  when={role() === "user"}
                  fallback={
                    <MarkdownView
                      text={text()}
                      resolveLink={resolveLink}
                      onLinkClick={openReviewCitation}
                    />
                  }
                >
                  <p>{text()}</p>
                </Show>
              )}
            </Show>
            <Show when={content().attachments}>
              {(attachments) => (
                <div classList={{ "mt-2": Boolean(content().text) }}>
                  <MessageAttachments files={attachments()} />
                </div>
              )}
            </Show>
            <Show when={props.msg.type === "shell" && props.msg}>
              {(shell) => <ShellMessage message={shell()} />}
            </Show>
            <For each={toolParts()}>
              {(part) => <ToolCallRenderer part={part} />}
            </For>
          </div>
        )}
      </Match>
    </Switch>
  );
}
