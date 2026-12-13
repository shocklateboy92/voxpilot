import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "./browser";
import { history, openSession } from "./data";
import { client } from "./dev";

test("saves the original file bytes in a new chat's selected directory", async ({
  app,
  workspace,
}) => {
  const bytes = Buffer.from([0, 255, 13, 10, 128]);
  await app.getByRole("button", { name: "Save to working directory" }).click();
  const dialog = app.getByRole("dialog", { name: "Save to working directory" });
  await expect(
    dialog.getByText(workspace.directory, { exact: true }),
  ).toBeVisible();
  await dialog.getByLabel("Choose file").setInputFiles({
    name: "original.bin",
    mimeType: "application/octet-stream",
    buffer: bytes,
  });
  await expect(dialog.getByLabel("Filename")).toHaveValue("original.bin");
  await dialog.getByLabel("Filename").fill("../upload.bin");
  const save = dialog.getByRole("button", { name: "Save file", exact: true });
  await expect(save).toBeDisabled();
  await dialog.getByLabel("Filename").fill("upload.bin");
  await save.click();
  const path = join(workspace.directory, "upload.bin");
  await expect(dialog.getByRole("status")).toContainText(path);
  expect(await readFile(path)).toEqual(bytes);
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(app.getByRole("heading", { name: "New Chat" })).toBeVisible();
});

test("saves pasted text without changing the current conversation or draft", async ({
  app,
  workspace,
}) => {
  const session = await history(workspace.directory, "Save a text file");
  await openSession(app, session.id);
  const message = app.getByRole("textbox", { name: "Message", exact: true });
  await message.fill("Unsent chat draft");
  const before = await client.message.list({ sessionID: session.id });

  await app.getByRole("button", { name: "Save to working directory" }).click();
  const dialog = app.getByRole("dialog", { name: "Save to working directory" });
  await dialog.getByRole("button", { name: "Text", exact: true }).click();
  const text = "  café\nsecond line\n";
  await dialog.getByLabel("Text to save").fill(text);
  await dialog.getByLabel("Filename").fill(".example-token");
  await dialog.getByRole("button", { name: "Save file", exact: true }).click();
  const path = join(workspace.directory, ".example-token");
  await expect(dialog.getByRole("status")).toContainText(path);
  expect(await readFile(path, "utf8")).toBe(text);

  await dialog.getByRole("button", { name: "Copy path", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "Path copied" }),
  ).toBeVisible();
  await app.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(message).toHaveValue("Unsent chat draft");
  const after = await client.message.list({ sessionID: session.id });
  expect(after.data).toEqual(before.data);
});
