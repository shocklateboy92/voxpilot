import GitBranch from "lucide-solid/icons/git-branch";
import { createResource, Show } from "solid-js";
import {
  fetchFileStatus,
  fetchGitBranch,
  type SdkFile,
} from "../../platform/api-client";
import { StatusBar } from "../../ui/StatusBar";

export function WorktreeStatus(props: { directory: string }) {
  const [status] = createResource(
    () => props.directory,
    async (directory) => {
      try {
        const [branch, files] = await Promise.all([
          fetchGitBranch(directory),
          fetchFileStatus(directory),
        ]);
        return { branch, files };
      } catch {
        // Status is optional; a failed lookup must not block the composer.
        return null;
      }
    },
  );
  const unavailable = () =>
    status.loading ? "Checking worktree…" : "Status unavailable";

  return (
    <StatusBar
      label="Worktree status"
      left={
        <Show when={status()} fallback={unavailable()}>
          {(current) => (
            <>
              <GitBranch size={14} class="shrink-0" aria-hidden="true" />
              <span
                class="min-w-0 truncate"
                title={current().branch ?? undefined}
              >
                {current().branch ?? "No branch"}
              </span>
              <span>·</span>
              <span
                class="shrink-0"
                classList={{ "text-ok": !current().files.length }}
              >
                {current().files.length
                  ? `${current().files.length} changed`
                  : "clean"}
              </span>
            </>
          )}
        </Show>
      }
      right={null}
      details={
        <Show when={status()} fallback={unavailable()}>
          {(current) => {
            const count = (kind: SdkFile["status"]) =>
              current().files.filter((file) => file.status === kind).length;
            return (
              <div>
                <div class="font-mono [overflow-wrap:anywhere]">
                  {current().branch ?? "No branch available"}
                </div>
                <Show
                  when={current().files.length}
                  fallback={
                    <span class="text-ok">Clean — no changed files</span>
                  }
                >
                  <div class="mt-1 text-xs text-muted">
                    {count("added")} added · {count("modified")} modified ·{" "}
                    {count("deleted")} deleted
                  </div>
                </Show>
              </div>
            );
          }}
        </Show>
      }
    />
  );
}
