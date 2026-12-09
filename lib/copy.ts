export const RULE = "Missing a day is fine. Just don't miss two in a row.";

export const PHASES = [
  {
    n: 1,
    title: "Water and a short walk",
    detail: "Every day, until they feel automatic.",
    key: "now",
  },
  {
    n: 2,
    title: "Whey and creatine",
    detail: "A checkmark, not a dose. The amount stays between you and someone you trust.",
    key: "fuel",
  },
  {
    n: 3,
    title: "Healthier meals",
    detail: "One swap at a time. Same life, one smaller change.",
    key: "meals",
  },
  {
    n: 4,
    title: "Home gym",
    detail: "Add a machine when you know its name. Photos can wait.",
    key: "gym",
  },
  {
    n: 5,
    title: "Sleep and wind-down",
    detail: "Screens down, lights low, bedtime in the same ballpark.",
    key: "sleep",
  },
] as const;
