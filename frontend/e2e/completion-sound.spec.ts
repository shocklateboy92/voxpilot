import { expect, idle, send, test } from "./browser";
import { markdownPrompt } from "./dev";

test("completion sound is off by default and plays once when enabled", async ({
  app,
}) => {
  // Record AudioBufferSourceNode.start() calls. Patching is idempotent
  // across navigations.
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
  const plays = () =>
    app.evaluate(
      () =>
        (window as unknown as { __completionPlays?: number })
          .__completionPlays ?? 0,
    );

  await patch();

  // Default is off: a completed response stays silent.
  await send(app, markdownPrompt);
  await idle(app);
  expect(await plays()).toBe(0);

  // Enable through the real settings toggle (a user gesture).
  await app.getByRole("button", { name: "Connection settings" }).click();
  await app.getByRole("button", { name: "on", exact: true }).click();
  await expect
    .poll(() =>
      app.evaluate(() =>
        sessionStorage.getItem("voxpilot-completion-sound"),
      ),
    )
    .toBe("on");
  // The toggle previews the sound; discard that play.
  await app.evaluate(() => {
    (window as unknown as { __completionPlays: number }).__completionPlays = 0;
  });
  await app.goBack();
  await patch();
  // The restored chat starts collapsed; open the controls before sending.
  await app
    .getByRole("button", { name: "Expand controls", exact: true })
    .click();
  await expect(
    app.getByRole("combobox", { name: "Model", exact: true }),
  ).toBeVisible();

  await send(app, markdownPrompt);
  await idle(app);
  expect(await plays()).toBe(1);
});
