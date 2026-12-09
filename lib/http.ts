import { requireIdentity } from "../cursor/identity.js";
import { HttpError } from "./errors";

export type Viewer = {
  owner: string;
  name: string;
  simulated: boolean;
  stage: "production" | "preview";
};

export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function begin(request: Request): Promise<Viewer | Response> {
  if (request.method !== "GET" && !sameSite(request)) {
    return json({ error: "That request came from the wrong place." }, 403);
  }
  const identity: unknown = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  const viewer = viewerFrom(identity);
  if (!viewer) return json({ error: "Sign in to open this book." }, 401);
  return viewer;
}

export async function readJson(request: Request): Promise<Record<string, unknown> | Response> {
  let text = "";
  try {
    text = await request.text();
  } catch {
    return json({ error: "Couldn't read that." }, 400);
  }
  if (text.length > 10_000) return json({ error: "That's too big." }, 413);
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return json({ error: "That wasn't a real request." }, 400);
    }
    return value as Record<string, unknown>;
  } catch {
    return json({ error: "That wasn't a real request." }, 400);
  }
}

export function safeMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "unknown";
  if (/postgres:\/\//i.test(message) || /DATABASE_URL/i.test(message)) return "database error";
  return message.slice(0, 300);
}

function sameSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site) return false;
  const origin = request.headers.get("origin");
  return origin !== null && origin !== "null" && origin !== "";
}

function viewerFrom(identity: unknown): Viewer | null {
  if (!identity || typeof identity !== "object") return null;
  const value = identity as Record<string, unknown>;
  if (value.verified !== true) return null;
  if (typeof value.sub !== "string" || value.sub.length === 0 || value.sub.length > 200) return null;
  const stage = value.stage === "preview" ? "preview" : "production";
  const personName = value.kind === "person" && typeof value.name === "string" ? value.name : "";
  return {
    owner: stage === "preview" ? `preview:${value.sub}` : value.sub,
    name: personName,
    simulated: value.simulated === true,
    stage,
  };
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  console.error(safeMessage(error));
  return json({ error: "Something went wrong saving that." }, 500);
}
