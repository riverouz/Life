const PATHS = {
  sun: "M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  calendar: "M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  scale: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm3.5 6.5a5 5 0 0 1 7 0M12 13l1.5-2.5",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  dumbbell: "M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11",
  timer: "M10 2h4M12 14l3-3M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  chevronLeft: "m15 5-7 7 7 7",
  chevronRight: "m9 5 7 7-7 7",
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  close: "M6 6l12 12M18 6 6 18",
  trash: "M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
  chart: "M4 20V10m6 10V4m6 16v-7m4 7H2",
  cloud: "M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1.5A3.5 3.5 0 0 1 17.5 18H7Z",
  drop: "M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-3.5-7a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
  share: "M12 15V3m0 0L8 7m4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7",
  pill: "m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7ZM8.5 8.5l7 7",
  fork: "M7 3v8m-3-8v5a3 3 0 0 0 6 0V3M7 11v10m10-18c-2 0-3 2.5-3 6s1 4 3 4v8",
  pen: "M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4",
  stand: "M12 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-3 17 1-8-3-1 2-6h6l2 6-3 1 1 8",
  spark: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M18 6l-2.5 2.5m-7 7L6 18",
  flame: "M12 22c4 0 7-2.8 7-7 0-4.2-3.2-6.6-4.2-10.2C12.3 6.3 11 8.6 11 11c-1.6-.6-2.6-2-3-3.4C6.2 9.6 5 12 5 15c0 4.2 3 7 7 7Zm0 0c-1.7 0-3-1.2-3-3 0-1.6 1.2-2.6 2-3.6.4 1 1.1 1.6 2 1.9.6-.8.9-1.6.9-2.6 1.3 1.1 1.1 2.6 1.1 4.3 0 1.8-1.3 3-3 3Z",
  home: "M3 11.5 12 4l9 7.5M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5",
  repeat: "M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  link: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4a3 3 0 0 0 3.2 4M17 6h3a3 3 0 0 1-3.2 4",
  feather: "M20 4C12 4 7 9 7 16v4M7 16h7M10 12h7.5C19 10 20 7 20 4",
  paw: "M12 20c-3 0-5-1.6-5-3.6 0-2.4 2.4-4.9 5-4.9s5 2.5 5 4.9c0 2-2 3.6-5 3.6ZM7.5 9.5a1.6 2 0 1 0 0-.1M10.3 6.6a1.6 2 0 1 0 0-.1M13.7 6.6a1.6 2 0 1 0 0-.1M16.5 9.5a1.6 2 0 1 0 0-.1",
  wind: "M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7",
  brain: "M9.5 4A3 3 0 0 0 6.6 6.3 3 3 0 0 0 4.8 11a3 3 0 0 0 1.3 5 3 3 0 0 0 5.9 1.5V5.6A2.5 2.5 0 0 0 9.5 4Zm5 0a3 3 0 0 1 2.9 2.3A3 3 0 0 1 19.2 11a3 3 0 0 1-1.3 5 3 3 0 0 1-5.9 1.5",
  leaf: "M5 20c0-9 5.5-15 15-16-.6 10-6.5 16-15 16Zm0 0 7.5-7.5",
  tie: "M9.5 3h5l-1.2 3.2L16 16.5 12 21l-4-4.5 2.7-10.3Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2",
  hourglass: "M6 2.5h12M6 21.5h12M7.5 2.5V6l4.5 6-4.5 6v3.5M16.5 2.5V6L12 12l4.5 6v3.5",
  bell: "M6 16v-5a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 5h4",
  camera: "M4 7.5h3l2-3h6l2 3h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1ZM12 17a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6Z",
  box: "M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4v-9Zm0 0L12 11.5l8.5-4M12 11.5v9",
  book: "M5 19.5v-14A2.5 2.5 0 0 1 7.5 3H19v14H7.5A2.5 2.5 0 0 0 5 19.5Zm0 0A2.5 2.5 0 0 0 7.5 22H19",
  ruler: "M3 16.5 16.5 3 21 7.5 7.5 21 3 16.5Zm4-4 2 2m1.5-5.5 2 2M14 5.5l2 2",
  ring: "M12 21a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM9 3h6l-3 4.5L9 3Z",
  mail: "M3.5 6h17v12h-17V6Zm0 .5 8.5 6.5 8.5-6.5",
  headphones: "M4 15.5V12a8 8 0 0 1 16 0v3.5M4 15h3v5.5H4V15Zm13 0h3v5.5h-3V15Z",
  mic: "M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-6-3a6 6 0 0 0 12 0m-6 6v3",
  sliders: "M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4M9 10v4M17 16v4",
  cookie: "M12 3a9 9 0 1 0 9 9 3.5 3.5 0 0 1-4.5-3.5A3.5 3.5 0 0 1 12 3ZM8.5 10.5h.01M14.5 15.5h.01M9.5 16h.01",
  sunrise: "M12 3v3.5M5.6 9.6l1.5 1.5m11.3-1.5-1.5 1.5M3 18h18M7 18a5 5 0 0 1 10 0M8 21.5h8",
  sunset: "M3 18h18M7 18a5 5 0 0 1 10 0M5.6 11.6l1.5 1.5m11.3-1.5-1.5 1.5M12 3v5m-2.5-2.5L12 8l2.5-2.5M8 21.5h8",
  flag: "M5 21.5V4h12.5l-2.2 4.2 2.2 4.3H5",
  tape: "M12 4a7 7 0 0 0 0 14h9M12 4a7 7 0 0 1 7 7v7M12 8.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM17 18v-2.500m-4 2.500v-2.500",
  steps: "M8.6 3.2c2 0 3 2 3 4.6 0 1.800-.5 3.200-1 4.700H6.300C5.600 11 5 9.500 5 7.600 5 5 6.500 3.200 8.600 3.200ZM6.700 15.600h3.900v.6a1.950 1.950 0 0 1-3.900 0v-.6ZM15.700 7.200c2.100 0 3.300 1.800 3.300 4.300 0 1.800-.5 3.200-1.200 4.800h-4.200c-.5-1.500-1-2.900-1-4.700 0-2.600 1.100-4.400 3.100-4.400ZM13.600 19.200h3.900v.4a1.950 1.950 0 0 1-3.900 0v-.4Z",
  coffee: "M4 9h12v4.5A5.5 5.5 0 0 1 10.5 19h-1A5.5 5.5 0 0 1 4 13.5V9Zm12 1.5h1.5a2.3 2.3 0 0 1 0 4.5H16M8 3.5v2.5m4-2.5v2.5",
  watch: "M8 7.5h8v9H8v-9ZM9 7.5 9.7 3h4.6l.7 4.5M9 16.5l.7 4.5h4.6l.7-4.5",
  music: "M9 18V5.5l11-2V16M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  scissors: "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.2 7.8 20 19.5M8.2 16.2 20 4.5",
  chat: "M4 5h16v11h-9l-5 4v-4H4V5Z",
  dice: "M8 3.5h8A4.500 4.500 0 0 1 20.500 8v8a4.500 4.500 0 0 1-4.500 4.500H8A4.500 4.500 0 0 1 3.500 16V8A4.500 4.500 0 0 1 8 3.500ZM8.5 8.5h.01M15.5 15.5h.01M15.5 8.5h.01M8.5 15.5h.01M12 12h.01",
  send: "M12 19V5M5.5 11.500 12 5l6.500 6.500",
  undo: "M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3",
  vibrate: "M8 4h8a1.500 1.500 0 0 1 1.500 1.500v13A1.500 1.500 0 0 1 16 20H8a1.500 1.500 0 0 1-1.500-1.500v-13A1.500 1.500 0 0 1 8 4ZM3 9v6M21 9v6",
  sound: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11",
  reply: "M9 6 4 11l5 5M4 11h9a7 7 0 0 1 7 7v1",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  hand: "M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v5.5m0-3a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.6 15a1.6 1.6 0 0 1 2.6-1.8L8 15",
  star: "m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 2.8 1.1-6.1-4.5-4.3 6.1-.8L12 3Z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5", draw = false }: { name: IconName; className?: string; draw?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={name === "chevronLeft" || name === "chevronRight" ? `${className} flip-rtl` : className}
      aria-hidden
    >
      <path d={PATHS[name]} pathLength={draw ? 1 : undefined} className={draw ? "check-draw" : undefined} />
    </svg>
  );
}

/** The line icon that stands in for an emoji in card titles and tabs, so every screen uses one icon family. */
const EMOJI_ICON: Record<string, IconName> = {
  "🔥": "flame", "🏠": "home", "🗓️": "calendar", "📅": "calendar", "🔁": "repeat", "📊": "chart", "📈": "trend", "🔗": "link",
  "🪺": "trophy", "🏆": "trophy", "🦅": "feather", "🐱": "paw", "🫧": "wind", "🌬️": "wind", "🧠": "brain", "🧘": "leaf", "🌿": "leaf",
  "🥗": "leaf", "🤵": "tie", "💈": "scissors", "🙂": "smile", "😊": "smile", "🖐️": "hand", "🕰️": "clock", "⏳": "hourglass",
  "🔔": "bell", "📸": "camera", "📷": "camera", "📦": "box", "📓": "book", "📝": "pen", "✍️": "pen", "📏": "ruler",
  "💧": "drop", "💍": "ring", "💌": "mail", "💊": "pill", "💃": "music", "🎧": "headphones", "🎤": "mic", "🎚️": "sliders",
  "🍫": "cookie", "🍖": "fork", "🍽️": "fork", "🥘": "fork", "🌙": "moon", "😴": "moon", "🌅": "sunrise", "🇮🇶": "flag",
  "✨": "spark", "☕": "coffee", "⌚": "watch", "🫶": "heart", "❤️": "heart", "⚖️": "scale", "🏋️": "dumbbell",
  "🪪": "user", "📋": "list", "☁️": "cloud", "⭐": "star", "⏱️": "timer", "☀️": "sun", "🧍": "stand", "🗒️": "list", "🍲": "fork",
};

/** An icon name for an emoji or a name, or null when there's no line icon for it. */
export function iconFor(glyph: unknown): IconName | null {
  if (typeof glyph !== "string") return null;
  if (glyph in PATHS) return glyph as IconName;
  return EMOJI_ICON[glyph] ?? EMOJI_ICON[glyph.replace(/️/g, "")] ?? EMOJI_ICON[glyph + "️"] ?? null;
}
