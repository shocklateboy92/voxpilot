import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "./browser";
import { client } from "./dev";

test("New Chat shows the selected worktree's status without a session", async ({
  app,
  workspace,
}) => {
  const status = app.getByRole("button", { name: "Worktree status" });
  await expect(status).toContainText("main");
  await expect(status).toContainText("2 changed");

  await app
    .getByRole("textbox", { name: "Worktree name" })
    .fill("status-check");
  await app.getByRole("button", { name: "New worktree" }).click();
  await expect(status).toContainText("clean");

  await writeFile(join(workspace.directory, "untracked.txt"), "new file\n");
  await app
    .getByRole("combobox", { name: "Worktree", exact: true })
    .selectOption("");
  await expect(status).toContainText("main");
  await expect(status).toContainText("3 changed");
  await status.click();
  await expect(
    app.getByRole("region", { name: "Worktree status details" }),
  ).toContainText("1 added · 2 modified · 0 deleted");

  const sessions = await client.session.list({ project: workspace.projectID });
  expect(sessions.data).toHaveLength(0);
});
