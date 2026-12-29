/** Picks the authors who appear in the AI feed, and what they make and suggest, out of database/. */

import type { Day } from "./entries.ts";

type Row = Record<string, string>;

const EXPERIENCE: Row = {
  builds: "Builds with AI",
  tests: "Tests AI",
  researches: "Researches AI",
  reports: "Reports on AI",
  "frontier lab": "Works at a frontier lab",
  "frontier lab, former": "Used to work at a frontier lab",
};

/** A quoted cell can hold commas, line breaks and doubled quotes. */
export function parseCsv(text: string): Row[] {
  const rows: string[][] = [[]];
  for (const [match, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    if (match === "") break;
    rows.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== ",") rows.push([]);
  }
  const [header, ...body] = rows.filter((row) => row.length > 0);
  return body.map((row) => Object.fromEntries(header.map((column, index) => [column, row[index] ?? ""])));
}

function toAuthor(row: Row, resources: Row[]) {
  const pick = (relation: string) =>
    resources
      .filter((item) => item.author === row.name && item.relation === relation)
      .map(({ kind, title, url, about }) => ({ kind, title, url, about }));

  return {
    who: row.who,
    site: row.site,
    interests: row.ai_interests.replace(/: flag .*/, ""),
    tie: row.ea_tie,
    tieEvidence: row.ea_evidence,
    tieSources: row.ea_source.split(" ").filter(Boolean),
    tieChecked: row.ea_checked,
    camp: row.camp,
    campNote: row.camp_note,
    leaning: row.ai_stance,
    experience: EXPERIENCE[row.ai_first_hand] ?? row.ai_first_hand,
    mistakes: row.ai_owns_mistakes,
    access: row.ai_access,
    checkedOn: row.labels_checked,
    made: pick("made"),
    suggests: pick("suggests"),
  };
}

export function findAuthors(days: Day[], rows: Row[], resources: Row[]) {
  const byName = new Map(rows.map((row) => [row.name, row]));
  const authors: Record<string, ReturnType<typeof toAuthor>> = {};
  const problems = resources
    .filter((item) => !byName.has(item.author))
    .map((item) => `${item.title}: ${item.author} is not in database/candidates.csv`);

  for (const { date, entries } of days) {
    if (!Array.isArray(entries)) continue;
    entries.forEach((entry, index) => {
      const name = `ai-entries/${date} entry ${index + 1}`;
      if (!Array.isArray(entry?.authors) || entry.authors.length === 0) problems.push(`${name}: authors is missing`);
      for (const author of entry?.authors ?? []) {
        const row = byName.get(author);
        if (row) authors[author] = toAuthor(row, resources);
        else problems.push(`${name}: ${author} is not in database/candidates.csv`);
      }
    });
  }
  return { authors, problems };
}
