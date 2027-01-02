import { expect, idle, send, test } from "./browser";
import { markdownPrompt, model, modelKey } from "./dev";

test("completion sound after fresh navigation to chat", async ({
  app,
  workspace,
}) => {
  const patch = async () => {
    await app.evaluate(() => {
      const w = window as unknown as {
        __completionPlays?: number;
        __completionPatched?: boolean;
      };
      w.__completionPlays ??= 0;
      if (w.__completionPatched) return;
      w.__completionPatched = true;
      const original = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (
        this: AudioBufferSourceNode,
        ...args: unknown[]
      ) {
        w.__completionPlays = (w.__completionPlays ?? 0) + 1;
        return original.apply(this, args as [number?, number?, number?]);
      };
    });
  };

  await patch();

  // Enable through the real settings toggle.
  await app.getByRole("button", { name: "Connection settings" }).click();
  await app.getByRole("button", { name: "on", exact: true }).click();
  await app.evaluate(() => {
    (window as unknown as { __completionPlays: number }).__completionPlays = 0;
  });

  // Fresh navigation to chat, as after connecting.
  const origin = new URL(app.url()).origin;
  const eventsReady = app.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/event" && response.ok(),
  );
  await app.goto(`${origin}/`, { waitUntil: "domcontentloaded" });
  await eventsReady;
  await patch();
  await app
    .getByRole("combobox", { name: "Project", exact: true })
    .selectOption(workspace.directory);
  await app
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption(modelKey);
  await app
    .getByRole("combobox", { name: "Thinking level", exact: true })
    .selectOption(model.variant);

  await send(app, markdownPrompt);
  await idle(app);

  expect(
    await app.evaluate(
      () =>
        (window as unknown as { __completionPlays?: number })
          .__completionPlays ?? 0,
    ),
  ).toBe(1);
});
