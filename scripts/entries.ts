/** Reads entries/<date>.json files and finds problems that would break the page. */

import { readdirSync, readFileSync } from "node:fs";

export interface Day {
  date: string;
  entries: unknown;
}

const TEXT_FIELDS = ["title", "url", "source", "topic", "format", "description"];

export function readDays(folder: URL): Day[] {
  return readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .reverse()
    .map((name) => ({
      date: name.slice(0, -".json".length),
      entries: JSON.parse(readFileSync(new URL(name, folder), "utf8")),
    }));
}

/** The same article can be linked with or without "www.", a trailing slash or a #section. */
function articleKey(url: string): string {
  return url.replace(/^https:\/\/(www\.)?/, "").replace(/#.*$/, "").replace(/\/$/, "");
}

export function findProblems(days: Day[], maxPerDay = 7): string[] {
  const problems: string[] = [];
  const firstUse = new Map<string, string>();

  for (const { date, entries } of days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.push(`${date}: the file name is not a date`);
    if (!Array.isArray(entries) || entries.length === 0 || entries.length > maxPerDay) {
      problems.push(`${date}: needs a list of 1 to ${maxPerDay} entries`);
      continue;
    }
    entries.forEach((entry, index) => {
      const name = `${date} entry ${index + 1}`;
      for (const field of TEXT_FIELDS) {
        if (typeof entry?.[field] !== "string" || !entry[field].trim()) problems.push(`${name}: ${field} is missing`);
      }
      if (!Number.isInteger(entry?.minutes) || entry.minutes < 1) problems.push(`${name}: minutes is not a whole number`);
      if (typeof entry?.url !== "string") return;
      if (!entry.url.startsWith("https://")) problems.push(`${name}: url does not start with https://`);
      const key = articleKey(entry.url);
      if (firstUse.has(key)) problems.push(`${name}: ${entry.url} is already used on ${firstUse.get(key)}`);
      else firstUse.set(key, date);
    });
  }
  return problems;
}
