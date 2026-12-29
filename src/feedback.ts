/** Stores what I thought of each entry: whether I opened it, one rating, and a note. */

const PICKS = ["good", "no", ""];
const MAX_NOTE = 5000;

/** A field left out keeps its saved value. An empty string clears it. */
export interface FeedbackUpdate {
  url: string;
  opened?: true;
  pick?: string;
  note?: string;
}

export function parseUpdate(body: unknown): FeedbackUpdate | null {
  if (typeof body !== "object" || body === null) return null;
  const { url, opened, pick, note } = body as Record<string, unknown>;
  if (typeof url !== "string" || !url.startsWith("https://") || url.length > 2000) return null;
  if (opened !== undefined && opened !== true) return null;
  if (pick !== undefined && !PICKS.includes(pick as string)) return null;
  if (note !== undefined && (typeof note !== "string" || note.length > MAX_NOTE)) return null;
  return { url, opened, pick, note } as FeedbackUpdate;
}

export async function listFeedback(db: D1Database) {
  const { results } = await db.prepare("SELECT url, opened_at, pick, note FROM feedback").all();
  return results;
}

export async function saveFeedback(db: D1Database, update: FeedbackUpdate): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO feedback (url, opened_at, pick, note, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (url) DO UPDATE SET
         opened_at = coalesce(opened_at, excluded.opened_at),
         pick = coalesce(excluded.pick, pick),
         note = coalesce(excluded.note, note),
         updated_at = excluded.updated_at`,
    )
    .bind(
      update.url,
      update.opened ? now : null,
      update.pick ?? null,
      update.note ?? null,
      now,
    )
    .run();
}
