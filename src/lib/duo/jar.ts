export type JarNote = { id: string; body: string; by: string; at: string };

export function parseJarNotes(raw: string | null): JarNote[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x): x is JarNote => !!x && typeof x.id === "string" && typeof x.body === "string" && x.body.trim().length > 0);
  } catch {
    return [];
  }
}

export function pickRandomNote(notes: readonly JarNote[], rng = Math.random): JarNote | null {
  if (!notes.length) return null;
  return notes[Math.floor(rng() * notes.length)] ?? notes[0];
}
