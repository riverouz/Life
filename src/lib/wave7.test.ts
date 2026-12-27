import { describe, expect, it } from "vitest";
import { parseHomeLens, pickDefaultDomainTab } from "./homeLayout";

describe("Wave 7 Home layout helpers", () => {
  it("picks sleep tab in the morning when sleep is not logged yet", () => {
    expect(pickDefaultDomainTab({ hour: 8, sleptLogged: false, isGymDay: false })).toBe("sleep");
    expect(pickDefaultDomainTab({ hour: 8, sleptLogged: true, isGymDay: false })).toBe("meals");
  });

  it("picks body/gym tab on gym afternoons and evenings", () => {
    expect(pickDefaultDomainTab({ hour: 17, sleptLogged: true, isGymDay: true })).toBe("body");
    expect(pickDefaultDomainTab({ hour: 17, sleptLogged: false, isGymDay: true })).toBe("body");
    expect(pickDefaultDomainTab({ hour: 17, sleptLogged: true, isGymDay: false })).toBe("meals");
  });

  it("defaults safely to meals when hour is null or outside special windows", () => {
    expect(pickDefaultDomainTab({ hour: null, sleptLogged: false, isGymDay: true })).toBe("meals");
    expect(pickDefaultDomainTab({ hour: 13, sleptLogged: false, isGymDay: true })).toBe("meals");
  });

  it("parses Home lens query parameters safely", () => {
    expect(parseHomeLens("together")).toBe("together");
    expect(parseHomeLens("today")).toBe("today");
    expect(parseHomeLens(null)).toBe("today");
    expect(parseHomeLens("invalid")).toBe("today");
  });
});
