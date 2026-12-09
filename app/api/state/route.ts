import { applyAction, getState } from "../../../lib/store";
import { begin, errorResponse, json, readJson } from "../../../lib/http";
import { isISODate } from "../../../lib/rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function todayFrom(request: Request): string | Response {
  const url = new URL(request.url);
  const day = url.searchParams.get("day");
  if (!isISODate(day)) return json({ error: "That day doesn't look right." }, 400);
  return day;
}

export async function GET(request: Request) {
  const viewer = await begin(request);
  if (viewer instanceof Response) return viewer;
  const day = todayFrom(request);
  if (day instanceof Response) return day;
  const week = new URL(request.url).searchParams.get("week");
  try {
    const state = await getState(viewer.owner, viewer, day, week);
    return json(state);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  const viewer = await begin(request);
  if (viewer instanceof Response) return viewer;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    const state = await applyAction(viewer.owner, viewer, body);
    return json(state);
  } catch (error) {
    return errorResponse(error);
  }
}
