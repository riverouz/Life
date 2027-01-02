export type JarNote = { id: string; body: string; by: string; at: string };

export function parseJarNotes(raw: string | null): JarNote[] {
  if (!raw) return [];
  try {
    const arr: unknown = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out: JarNote[] = [];
    for (const item of arr) {
      if (!item || typeof item !== "object") continue;
      const x = item as Record<string, unknown>;
      if (typeof x.id !== "string" || !x.id.trim()) continue;
      if (typeof x.body !== "string" || !x.body.trim()) continue;
      out.push({
        id: x.id,
        body: x.body,
        by: typeof x.by === "string" && x.by.trim() ? x.by : "Me",
        at: typeof x.at === "string" && Number.isFinite(Date.parse(x.at)) ? x.at : new Date(0).toISOString(),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function pickRandomNote(notes: readonly JarNote[], rng = Math.random): JarNote | null {
  if (!notes.length) return null;
  const r = rng();
  const idx = Number.isFinite(r) ? Math.max(0, Math.min(notes.length - 1, Math.floor(r * notes.length))) : 0;
  return notes[idx] ?? notes[0];
}
