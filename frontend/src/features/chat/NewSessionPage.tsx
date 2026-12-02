/**
 * New session page — shown when no session is active.
 *
 * Displays a centered heading with a project selector, worktree picker
 * (with inline creation), server picker, and a chat input.
 * When the user sends their first message, a session is created and
 * the view transitions instantly to the chat.
 *
 * Supports swipe-left to navigate to the most recent existing session.
 */

import Plus from "lucide-solid/icons/plus";
import {
  batch,
  createMemo,
  createResource,
  createSignal,
  For,
  Show,
} from "solid-js";
import {
  activeSessionId,
  createSessionAndSend,
  navigateNext,
  rootSessions,
} from "../../app/navigation";
import { store } from "../../app/store";
import { createWorktree, fetchWorktrees } from "../../platform/api-client";
import { client } from "../../platform/connection";
import { type PromptDraft, preparePrompt } from "../../platform/prompt-files";
import { fetchVocabulary } from "../../platform/vocabulary";
import { Button } from "../../ui/Button";
import { Select } from "../../ui/Select";
import { SwipeablePane } from "../../ui/SwipeablePane";
import { TextInput } from "../../ui/TextInput";
import { ServerPicker } from "../connection/ServerPicker";
import { effectiveAgent } from "./agent-selection";
import { moveNewComposerDraft } from "./create-composer-draft";
import { MessageComposer } from "./MessageComposer";
import { ModelPicker } from "./ModelPicker";
import { selectedModel, selectedVariant } from "./preferences";
import { isSelectableProject } from "./project-selection";
import { WorktreeStatus } from "./WorktreeStatus";

const ALWAYS_FALSE = () => false;

export function NewSessionPage(
  props: { onSend?: () => void; onCompose?: () => void } = {},
) {
  const [sending, setSending] = createSignal(false);
  const [creatingWorktree, setCreatingWorktree] = createSignal(false);
  const [worktreeName, setWorktreeName] = createSignal("");

  const projects = createMemo(() => store.projects.filter(isSelectableProject));
  // Keep the service's installation directory out of both the options and default.
  const [requestedProjectDir, setSelectedProjectDir] = createSignal<
    string | undefined
  >(store.currentProject?.canonical);
  const [selectedWorktreeDir, setSelectedWorktreeDir] = createSignal<
    string | undefined
  >(undefined);

  // Derived: the full Project object for the selected directory
  const selectedProject = createMemo(() => {
    const dir = requestedProjectDir();
    return projects().find((p) => p.canonical === dir) ?? projects()[0];
  });
  const selectedProjectDir = () => selectedProject()?.canonical;
  const chatDirectory = () => selectedWorktreeDir() ?? selectedProjectDir();
  const isGitProject = () => selectedProject()?.vcs === "git";

  // Fetch worktrees on demand — refetches when the selected git project changes
  const worktreeSource = () => {
    const project = selectedProject();
    return project?.vcs === "git" ? project.canonical : undefined;
  };
  const [worktrees, { refetch: refetchWorktrees }] = createResource(
    worktreeSource,
    fetchWorktrees,
    { initialValue: [] },
  );

  /** Display name for a project — use name if available, otherwise last path segment. */
  function projectLabel(worktree: string, name?: string): string {
    if (name) return name;
    const parts = worktree.split("/");
    return parts[parts.length - 1] ?? worktree;
  }

  /** Display name for a worktree directory — last path segment. */
  function worktreeLabel(dir: string): string {
    const parts = dir.split("/");
    return parts[parts.length - 1] ?? dir;
  }

  async function handleSubmit(draft: PromptDraft): Promise<boolean> {
    // Use the selected worktree directory, falling back to the project root
    const directory = chatDirectory();
    if (!directory) return false;
    props.onCompose?.();
    const agent = effectiveAgent();
    const model = selectedModel();
    const variant = selectedVariant();

    setSending(true);
    try {
      const content = await preparePrompt(draft.text, draft.files);
      let createdSessionID: string | undefined;
      await createSessionAndSend(
        content,
        agent,
        directory,
        model,
        variant,
        (sessionID) => {
          createdSessionID = sessionID;
          moveNewComposerDraft(sessionID);
        },
      );
      if (activeSessionId() === createdSessionID) props.onSend?.();
      return true;
    } finally {
      setSending(false);
    }
  }

  async function handleCreateWorktree(): Promise<void> {
    const dir = selectedProjectDir();
    if (!dir || creatingWorktree()) return;

    const name = worktreeName().trim() || undefined;
    setCreatingWorktree(true);
    try {
      const wt = await createWorktree(dir, name);
      await refetchWorktrees();
      setSelectedWorktreeDir(wt.directory);
      setWorktreeName("");
    } finally {
      setCreatingWorktree(false);
    }
  }

  const canSwipeLeft = () => rootSessions().length > 0;
  const busy = () => sending() || creatingWorktree();

  return (
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Show when={isGitProject() && chatDirectory()} keyed>
        {(directory) => <WorktreeStatus directory={directory} />}
      </Show>
      <SwipeablePane
        class="flex min-h-0 flex-1 flex-col items-center justify-center-safe overflow-y-auto px-4 py-8"
        style={{
          "padding-top": isGitProject()
            ? "var(--status-bar-clearance)"
            : undefined,
        }}
        canSwipeLeft={canSwipeLeft}
        canSwipeRight={ALWAYS_FALSE}
        onSwipeLeft={navigateNext}
      >
        <div class="flex w-full max-w-lg flex-col items-center gap-5">
          <h1 class="m-0 text-2xl font-semibold text-text">New Chat</h1>

          <Show when={projects().length > 1}>
            <Select
              class="w-full"
              density="compact"
              mono
              aria-label="Project"
              value={selectedProjectDir() ?? ""}
              onChange={(e) => {
                const directory = e.currentTarget.value || undefined;
                batch(() => {
                  setSelectedProjectDir(directory);
                  setSelectedWorktreeDir(undefined);
                });
              }}
              disabled={busy()}
            >
              <For each={projects()}>
                {(project) => (
                  <option value={project.canonical}>
                    {projectLabel(project.canonical, project.name)}
                  </option>
                )}
              </For>
            </Select>
          </Show>

          <Show when={isGitProject()}>
            <div class="worktree-section flex w-full flex-col gap-2">
              <Select
                class="w-full"
                density="compact"
                mono
                aria-label="Worktree"
                value={selectedWorktreeDir() ?? ""}
                onChange={(e) => {
                  setSelectedWorktreeDir(e.currentTarget.value || undefined);
                }}
                disabled={busy()}
              >
                <option value="">Main worktree</option>
                <For each={worktrees()}>
                  {(dir) => <option value={dir}>{worktreeLabel(dir)}</option>}
                </For>
              </Select>

              <div class="flex items-center gap-2">
                <TextInput
                  type="text"
                  class="flex-1"
                  density="compact"
                  mono
                  aria-label="Worktree name"
                  placeholder="Worktree name (optional)"
                  value={worktreeName()}
                  onInput={(e) => setWorktreeName(e.currentTarget.value)}
                  disabled={busy()}
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  class="whitespace-nowrap"
                  onClick={() => void handleCreateWorktree()}
                  disabled={busy()}
                >
                  <Plus size={14} />
                  {creatingWorktree() ? "Creating..." : "New worktree"}
                </Button>
              </div>
            </div>
          </Show>

          <ServerPicker />
          <ModelPicker fullWidth />

          <MessageComposer
            disabled={busy()}
            onSend={handleSubmit}
            voiceDirectory={chatDirectory()}
            readVoiceVocabulary={(directory, signal) =>
              fetchVocabulary(directory, client, signal)
            }
          />
        </div>
      </SwipeablePane>
    </div>
  );
}
