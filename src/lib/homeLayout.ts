export type HomeLens = "today" | "together";
export type HomeDomainTab = "meals" | "sleep" | "body";

/** Picks the most helpful default domain tab on Home by time of day and status. */
export function pickDefaultDomainTab(input: {
  hour: number | null;
  sleptLogged: boolean;
  isGymDay: boolean;
}): HomeDomainTab {
  if (!input.sleptLogged && input.hour !== null && input.hour >= 5 && input.hour < 11) {
    return "sleep";
  }
  if (input.isGymDay && input.hour !== null && input.hour >= 15 && input.hour <= 21) {
    return "body";
  }
  return "meals";
}

/** Parses optional ?lens= query parameter into a valid Home lens. */
export function parseHomeLens(param: string | null): HomeLens {
  return param === "together" ? "together" : "today";
}
