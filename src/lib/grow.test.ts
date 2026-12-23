import { expect, it } from "vitest";
import { hole } from "./grow";

it("the opening is exactly the card, and never reaches outside the screen", () => {
  expect(hole({ x: 20, y: 400, w: 160, h: 180 }, 384, 832, 34)).toBe("inset(400.0px 204.0px 252.0px 20.0px round 34px)");
  expect(hole({ x: -30, y: 780, w: 500, h: 180 }, 384, 832, 34)).toBe("inset(780.0px 0.0px 0.0px 0.0px round 34px)");
});
