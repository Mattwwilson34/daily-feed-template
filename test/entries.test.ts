import assert from "node:assert/strict";
import { test } from "node:test";
import { findProblems } from "../scripts/entries.ts";

const entry = {
  title: "Hydraulic ram",
  url: "https://example.com/ram",
  source: "Wikipedia",
  topic: "Engineering",
  format: "article",
  minutes: 9,
  description: "A pump with no motor.",
};

test("an entry with a missing field is refused", () => {
  const { description, ...incomplete } = entry;

  const problems = findProblems([{ date: "2026-12-25", entries: [incomplete] }]);

  assert.deepEqual(problems, ["2026-12-25 entry 1: description is missing"]);
});

test("a link already used on another day is refused", () => {
  const repeat = { ...entry, url: "https://www.example.com/ram/#history" };

  const problems = findProblems([
    { date: "2026-12-25", entries: [entry] },
    { date: "2026-12-24", entries: [repeat] },
  ]);

  assert.equal(problems.length, 1);
  assert.match(problems[0], /already used on 2026-12-25/);
});
