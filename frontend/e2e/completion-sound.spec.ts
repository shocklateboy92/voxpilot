import { expect, idle, send, test } from "./browser";
import { markdownPrompt } from "./dev";

test("completion sound is off by default and plays once when enabled", async ({
  app,
}) => {
  // Record Audio.play() calls. Patching is idempotent across navigations.
  const patch = async () => {
    await app.evaluate(() => {
      const w = window as unknown as {
        __completionPlays?: string[];
        __completionPatched?: boolean;
      };
      w.__completionPlays ??= [];
      if (w.__completionPatched) return;
      w.__completionPatched = true;
      const original = HTMLAudioElement.prototype.play;
      HTMLAudioElement.prototype.play = function () {
        // currentSrc is empty until load resolves; src is set synchronously.
        w.__completionPlays?.push(this.src);
        return original.call(this);
      };
    });
  };
  const plays = () =>
    app.evaluate(
      () =>
        (window as unknown as { __completionPlays?: string[] })
          .__completionPlays ?? [],
    );

  await patch();

  // Default is off: a completed response stays silent.
  await send(app, markdownPrompt);
  await idle(app);
  expect(await plays()).toEqual([]);

  // Enable through the real settings toggle (a user gesture).
  await app.getByRole("button", { name: "Connection settings" }).click();
  await app.getByRole("button", { name: "on", exact: true }).click();
  await expect
    .poll(() => app.evaluate(() => sessionStorage.getItem("voxpilot-completion-sound")))
    .toBe("on");
  // The toggle previews the sound; discard that play.
  await app.evaluate(() => {
    (window as unknown as { __completionPlays: string[] }).__completionPlays =
      [];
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
  expect(
    (await plays()).map((src) => new URL(src, "http://localhost").pathname),
  ).toEqual([
    "/sounds/completion-knock.mp3",
  ]);
});
