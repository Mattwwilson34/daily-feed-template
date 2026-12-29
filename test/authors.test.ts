import assert from "node:assert/strict";
import { test } from "node:test";
import { findAuthors } from "../scripts/authors.ts";

test("an entry whose author is not in the database is refused", () => {
  const days = [{ date: "2026-12-26", entries: [{ authors: ["Ada Lovelase"] }] }];

  const { problems } = findAuthors(days, [], []);

  assert.deepEqual(problems, ["space-entries/2026-12-26 entry 1: Ada Lovelase is not in database/authors.csv"]);
});
