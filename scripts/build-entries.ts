/** Checks each feed's <date>.json files, then writes one file per feed and one of AI authors to public/. */

import { readFileSync, writeFileSync } from "node:fs";
import { findAuthors, parseCsv } from "./authors.ts";
import { findProblems, readDays } from "./entries.ts";

const root = new URL("../", import.meta.url);
const feeds = [
  { folder: "entries/", output: "public/entries.json", maxPerDay: 7 },
  { folder: "ai-entries/", output: "public/ai-entries.json", maxPerDay: 10 },
].map((feed) => ({ ...feed, days: readDays(new URL(feed.folder, root)) }));

const problems = feeds.flatMap(({ folder, days, maxPerDay }) =>
  findProblems(days, maxPerDay).map((problem) => folder + problem),
);

const readCsv = (name: string) => parseCsv(readFileSync(new URL(`database/${name}.csv`, root), "utf8"));
const { authors, problems: authorProblems } = findAuthors(feeds[1].days, readCsv("candidates"), readCsv("resources"));
problems.push(...authorProblems);

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}

for (const { folder, output, days } of feeds) {
  writeFileSync(new URL(output, root), JSON.stringify(days));
  console.log(`${folder} has ${days.length} days ready`);
}

writeFileSync(new URL("public/authors.json", root), JSON.stringify(authors));
