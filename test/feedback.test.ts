import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { getPlatformProxy } from "wrangler";
import { listFeedback, saveFeedback } from "../src/feedback.ts";

const url = "https://example.com/article";
let platform: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

before(async () => {
  platform = await getPlatformProxy<Env>({ persist: false });
  const folder = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(folder).sort()) {
    await platform.env.DB.prepare(readFileSync(new URL(name, folder), "utf8")).run();
  }
});

after(() => platform.dispose());

test("a saved rating and note come back", async () => {
  await saveFeedback(platform.env.DB, { url, pick: "good", note: "more of this" });

  const [saved] = await listFeedback(platform.env.DB);

  assert.equal(saved.url, url);
  assert.equal(saved.pick, "good");
  assert.equal(saved.note, "more of this");
});

test("opening a rated entry keeps its rating and note", async () => {
  await saveFeedback(platform.env.DB, { url, opened: true });

  const [saved] = await listFeedback(platform.env.DB);

  assert.ok(saved.opened_at);
  assert.equal(saved.pick, "good");
  assert.equal(saved.note, "more of this");
});
