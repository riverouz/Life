import { useSyncExternalStore } from "react";
import type { Role, Wear } from "./types";

/**
 * What the two characters can put on. Every piece is a few flat shapes in the axes of the drawing
 * (see BeanShape: feet at (0,0), the top of the head at y -130, eyes at -88, mouth at -66, front is +x),
 * and both the still drawing and the moving one read them from here.
 */
export type Slot = keyof Wear;
export const SLOTS = ["hat", "face", "neck", "body"] as const satisfies readonly Slot[];
/** A path, its colour, and a width when it is a line rather than a filled shape. */
export type Bit = readonly [d: string, col: string, line?: number];
/** What opens a piece: that many flowers in the garden, the last month before the wedding, a honeymoon that has a date,
 *  or a week of days on which both did a habit they share. */
export type Need = number | "wedding" | "trip" | "two";
export type Piece = {
  slot: Slot; name: readonly [en: string, ar: string]; need: Need; bits: readonly Bit[];
  /** Behind the body. */
  back?: readonly Bit[];
  /** The hair is under it. */
  tops?: boolean;
  /** Cloth on the body: it bends with it. Only M, C, S, q, Q and Z in these paths. */
  soft?: boolean;
};

const INK = "#1b2445", RED = "#ff5d4d", ROSE = "#ff9db0", SNOW = "#ffffff", SUN = "#ffd873", LEAF = "#3fa37a", WOOD = "#b9743a", NAVY = "#2c3a6e", PLUM = "#7a56c9", MINT = "#9be0c4", CREAM = "#fff1d6";
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0${-r * 2} 0Z`;
const heart = (x: number, y: number, k: number) => `M${x} ${y + 6 * k}C${x - 7 * k} ${y + k} ${x - 10 * k} ${y - 2 * k} ${x - 10 * k} ${y - 6 * k}A${5 * k} ${5 * k} 0 0 1 ${x} ${y - 8 * k}A${5 * k} ${5 * k} 0 0 1 ${x + 10 * k} ${y - 6 * k}C${x + 10 * k} ${y - 2 * k} ${x + 7 * k} ${y + k} ${x} ${y + 6 * k}Z`;
const star = (x: number, y: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.48 : r; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join("L")}Z`;
const bloom = (x: number, y: number, r: number, col: string, mid = SUN): Bit[] => [[[0, 1, 2, 3, 4].map((i) => dot(+(x + Math.cos((i * 6.283) / 5 - 1.57) * r).toFixed(1), +(y + Math.sin((i * 6.283) / 5 - 1.57) * r).toFixed(1), +(r * 0.72).toFixed(1))).join(""), col], [dot(x, y, +(r * 0.62).toFixed(1)), mid]];
/** The lower half of the body, up to a neckline: what a shirt covers. */
const SHIRT = "M-46-54C-46-21-31-9 0-9S46-21 46-54C28-42 14-39 0-39S-28-42-46-54Z";

export const PIECES = {
  // ---------------------------------------------------------------- on the head
  beanie: { slot: "hat", name: ["Beanie", "قبعة صوف"], need: 0, tops: true, bits: [["M-36-109C-38-134-20-147 0-147S38-134 36-109Z", RED], ["M-39-117Q0-127 39-117V-104Q0-114-39-104Z", "#ffc9bd"], [dot(0, -150, 8.5), "#ffc9bd"]] },
  bow: { slot: "hat", name: ["Hair bow", "فيونكة"], need: 0, bits: [["M-18-128q-24-16-28-4t4 22q8 4 24-12ZM-14-128q18-22 26-12t2 23q-8 5-27-6Z", RED], [dot(-16, -125, 6), "#d8402f"]] },
  cap: { slot: "hat", name: ["Cap", "كاب"], need: 0, tops: true, bits: [["M-35-108C-37-132-20-144 0-144S37-132 35-108Q0-119-35-108Z", LEAF], ["M4-117q40-9 60 6 0 9-12 7-22-8-46-3Z", "#2c7d5b"], [dot(0, -144, 4), "#2c7d5b"], [star(2, -127, 7), SNOW]] },
  cat: { slot: "hat", name: ["Cat ears", "أذنا قطة"], need: 0, bits: [["M-37-108L-38-140-13-126ZM37-108L38-140 13-126Z", INK], ["M-31-116L-32-131-20-124ZM31-116L32-131 20-124Z", ROSE]] },
  party: { slot: "hat", name: ["Party hat", "قبعة الحفلات"], need: 3, tops: true, bits: [["M-22-120L3-160 26-120Q2-110-22-120Z", PLUM], ["M-9-141L16-138 20-131-14-133Z", SUN], [dot(3, -161, 6.5), RED], [dot(-6, -124, 3) + dot(12, -124, 3), SNOW]] },
  flowers: { slot: "hat", name: ["Flower crown", "إكليل زهور"], need: 5, bits: [["M-33-111Q0-131 33-111", LEAF, 5], ...bloom(-27, -115, 5.5, ROSE), ...bloom(-9, -122, 6.5, SNOW), ...bloom(11, -122, 6.5, RED), ...bloom(28, -114, 5.5, ROSE)] },
  phones: { slot: "hat", name: ["Headphones", "سماعات"], need: 8, bits: [["M-44-88C-46-146 46-146 44-88", INK, 6], ["M-54-98q0-6 6-6h6v32h-6q-6 0-6-6ZM54-98q0-6-6-6h-6v32h6q6 0 6-6Z", RED]] },
  chef: { slot: "hat", name: ["Chef's hat", "قبعة الشيف"], need: 12, tops: true, bits: [["M-32-118C-52-124-50-147-29-146-24-161 24-161 29-146 50-147 52-124 32-118Z", SNOW], ["M-35-122Q0-132 35-122V-105Q0-116-35-105Z", "#dfe7f5"]] },
  frog: { slot: "hat", name: ["Frog hood", "قبعة الضفدع"], need: 16, tops: true, bits: [["M-39-104C-41-134-22-144 0-144S41-134 39-104Q0-117-39-104Z", "#7cc576"], [dot(-22, -141, 11) + dot(22, -141, 11), "#7cc576"], [dot(-22, -142, 7) + dot(22, -142, 7), SNOW], [dot(-20, -141, 3.5) + dot(24, -141, 3.5), INK], ["M-12-124q12 7 24 0", INK, 3]] },
  halo: { slot: "hat", name: ["Halo", "هالة"], need: 21, bits: [["M-24-150a24 7 0 1 0 48 0a24 7 0 1 0-48 0Z", SUN, 6]] },
  crown: { slot: "hat", name: ["Crown", "تاج"], need: 27, tops: true, bits: [["M-28-114L-33-147-15-133 0-154 15-133 33-147 28-114Q0-124-28-114Z", "#ff9f2e"], ["M-28-114L-29-122Q0-132 29-122L28-114Q0-124-28-114Z", "#d9731a"], [dot(0, -138, 4.5), SNOW], [dot(-17, -127, 3) + dot(17, -127, 3), RED]] },
  wizard: { slot: "hat", name: ["Wizard hat", "قبعة الساحر"], need: 45, tops: true, bits: [["M-24-116C-14-134-8-148 14-160 8-146 18-132 25-116Z", PLUM], ["M-46-112Q0-130 46-112 40-101 0-108-40-101-46-112Z", "#5b3ca3"], [star(4, -132, 7), SUN]] },
  sunhat: { slot: "hat", name: ["Sun hat", "قبعة شمس"], need: "trip", tops: true, bits: [["M-26-116C-26-142-14-146 0-146S26-142 26-116Z", "#ffdf9e"], ["M-26-124Q0-132 26-124V-114Q0-122-26-114Z", RED], ["M-54-108Q0-130 54-108 44-98 0-108-44-98-54-108Z", "#f6c66f"]] },
  veil: { slot: "hat", name: ["Veil", "طرحة"], need: "wedding", back: [["M0-136C-46-134-70-70-66-8Q-40-16 0-8 40-16 66-8C70-70 46-134 0-136Z", "#f4f7ff"]], bits: [["M-34-109Q0-133 34-109L31-117Q0-143-31-117Z", SNOW], ...bloom(-20, -121, 5, ROSE), ...bloom(-4, -127, 5.5, SNOW), ...bloom(13, -125, 5, ROSE)] },
  tophat: { slot: "hat", name: ["Top hat", "قبعة رسمية"], need: "wedding", tops: true, bits: [["M-23-114L-26-156Q0-162 26-156L23-114Z", INK], ["M-24-128Q0-136 24-128L23-116Q0-124-23-116Z", RED], ["M-42-112Q0-128 42-112 34-104 0-110-34-104-42-112Z", INK]] },
  sprout: { slot: "hat", name: ["Sprout", "برعم"], need: 0, bits: [["M1-128Q-2-138 1-147", LEAF, 5], ["M1-145C-6-160-22-160-27-154-22-143-10-140 1-145Z", "#7cc576"], ["M1-145C6-163 24-165 30-158 26-145 12-140 1-145Z", LEAF]] },
  bunny: { slot: "hat", name: ["Bunny ears", "أذنا أرنب"], need: 6, bits: [["M-26-118C-36-140-34-164-24-165-12-165-8-142-8-126ZM8-126C8-142 14-165 25-165 35-163 36-140 26-118Z", SNOW], ["M-22-126C-27-142-27-156-23-157-17-156-15-142-14-129ZM14-129C15-142 18-156 23-157 28-155 27-141 22-126Z", ROSE]] },
  chick: { slot: "hat", name: ["Chick on top", "كتكوت"], need: 10, bits: [["M-24-126C-26-134-16-138-12-134-4-131 14-131 24-138 28-128 20-117 0-117-14-117-22-119-24-126Z", WOOD], ["M-15-131C-19-147-8-157 3-157 15-157 22-147 18-131 8-127-6-127-15-131Z", SUN], ["M17-148L29-144 18-140Z", "#ff9f2e"], [dot(10, -147, 2.6), INK]] },
  beret: { slot: "hat", name: ["Beret", "بيريه"], need: 19, tops: true, bits: [["M-34-112C-56-122-44-146-8-146 26-146 46-128 37-112Q0-126-34-112Z", RED], ["M-6-145Q-9-150-6-156", "#d8402f", 5], ["M-34-112Q0-128 37-112V-106Q0-120-34-106Z", "#d8402f"]] },
  star2: { slot: "hat", name: ["Matching stars", "نجوم متطابقة"], need: "two", bits: [["M-20-122Q-24-138-26-146M20-122Q24-138 26-146", INK, 4], [star(-27, -152, 12) + star(27, -152, 12), SUN]] },
  nightcap: { slot: "hat", name: ["Nightcap", "قبعة النوم"], need: 2, tops: true, bits: [["M36-108C36-138 12-150-14-146-40-142-54-126-56-104-46-116-40-114-36-106Z", "#8fb4ff"], ["M-39-116Q0-127 39-116V-103Q0-114-39-103Z", SNOW], [dot(-56, -101, 7.5), SNOW]] },

  // ---------------------------------------------------------------- on the face
  specs: { slot: "face", name: ["Round glasses", "نظارة"], need: 0, bits: [[dot(-15, -88, 13.5) + dot(17, -88, 13.5) + "M-1.5-89q2.5-3 5 0M-28-90l-12-3M30-90l12-3", INK, 3.5]] },
  hearts: { slot: "face", name: ["Heart glasses", "نظارة قلوب"], need: 4, bits: [[heart(-15, -87, 1.55) + heart(17, -87, 1.55) + "M-1-92h4M-31-94l-9-3M33-94l9-3", RED, 4]] },
  tash: { slot: "face", name: ["Moustache", "شارب"], need: 7, bits: [["M0-77C-6-83-18-81-24-71-16-69-6-68 0-73 6-68 16-69 24-71 18-81 6-83 0-77Z", INK]] },
  star: { slot: "face", name: ["Star glasses", "نظارة نجوم"], need: 18, bits: [[star(-15, -88, 17) + star(17, -88, 17) + "M-3-92h8", "#ff9f2e", 4]] },
  nose: { slot: "face", name: ["Red nose", "أنف أحمر"], need: 14, bits: [[dot(1, -78, 6), RED]] },
  cheeks: { slot: "face", name: ["Heart cheeks", "خدود قلوب"], need: 3, bits: [[heart(-28, -72, 0.72) + heart(30, -72, 0.72), RED]] },
  patch: { slot: "face", name: ["Eye patch", "عصابة قرصان"], need: 26, bits: [["M-43-104Q0-112 44-84", INK, 4], ["M-29-99Q-15-104-1-98C0-82-6-74-15-74S-30-82-29-99Z", INK]] },
  mask: { slot: "face", name: ["Snorkel", "نظارة غوص"], need: "trip", bits: [["M-34-104h70q4 0 4 5v16q0 12-13 12-9 0-13-7-3-6-13-6t-13 6q-4 7-13 7-13 0-13-12v-16q0-5 4-5Z", "#ff9f2e", 5], ["M41-70h8V-140", "#ff9f2e", 6]] },

  // ---------------------------------------------------------------- round the neck
  scarf: { slot: "neck", name: ["Scarf", "وشاح"], need: 0, soft: true, bits: [["M14-44C22-38 26-30 24-16 18-13 12-13 8-15 10-26 8-36 4-42Z", "#d8402f"], ["M-46-58C-28-46-14-43 0-43S28-46 46-58C46-50 46-46 44-42 28-31 14-29 0-29S-28-31-44-42C-46-46-46-50-46-58Z", RED]] },
  bowtie: { slot: "neck", name: ["Bow tie", "ربطة فراشة"], need: 2, bits: [["M0-43L-20-54V-32ZM0-43L20-54V-32Z", INK], [dot(0, -43, 5.5), "#3a4a86"]] },
  pearls: { slot: "neck", name: ["Pearls", "لؤلؤ"], need: 6, bits: [[[-38, -29, -19.5, -9.8, 0, 9.8, 19.5, 29, 38].map((x) => dot(x, +(-39 - (x * x) / 105).toFixed(1), 4.7)).join(""), SNOW]] },
  tie: { slot: "neck", name: ["Tie", "ربطة عنق"], need: 10, bits: [["M-7-49H7L4-40 10-20 0-11-10-20-4-40Z", RED], ["M-7-49H7L4-40H-4Z", "#d8402f"]] },
  medal: { slot: "neck", name: ["Medal", "ميدالية"], need: 24, bits: [["M-34-51L-6-28 6-28 34-51", RED, 6], [dot(0, -26, 10.5), "#ff9f2e"], [star(0, -26, 7), SNOW]] },
  bell: { slot: "neck", name: ["Bell collar", "طوق بجرس"], need: 17, bits: [["M-43-55Q0-29 43-55", RED, 8], [dot(0, -34, 8.5), SUN], ["M-6-33H6M0-33V-28", WOOD, 2.5]] },
  locket: { slot: "neck", name: ["Matching hearts", "قلبان متطابقان"], need: "two", bits: [["M-38-54Q0-22 38-54", SUN, 3.5], [heart(-7, -32, 1.05), RED], [heart(8, -28, 1.05), SNOW]] },
  camera: { slot: "neck", name: ["Camera", "كاميرا"], need: "trip", bits: [["M-38-55L-16-34M38-55L16-34", WOOD, 4], ["M-20-38h9l4-5h14l4 5h9q4 0 4 4v15q0 4-4 4h-40q-4 0-4-4v-15q0-4 4-4Z", INK], [dot(0, -26, 8.5), SNOW], [dot(0, -26, 5), "#8fb4ff"]] },
  lei: { slot: "neck", name: ["Flower garland", "عقد زهور"], need: "trip", bits: [["M-40-52Q0-24 40-52", LEAF, 5], ...bloom(-34, -49, 5, RED), ...bloom(-18, -42, 5, SNOW), ...bloom(0, -38, 5.5, ROSE), ...bloom(18, -42, 5, SNOW), ...bloom(34, -49, 5, RED)] },

  // ---------------------------------------------------------------- on the body
  stripes: { slot: "body", name: ["Striped top", "قميص مخطط"], need: 0, soft: true, bits: [[SHIRT, SNOW], ["M-45-43C-30-33-14-30 0-30S30-33 45-43C44-39 43-36 42-34 28-25 14-23 0-23S-28-25-42-34C-43-36-44-39-45-43Z", RED], ["M-34-22C-22-17-12-16 0-16S22-17 34-22C24-12 12-10 0-10S-24-12-34-22Z", RED]] },
  overalls: { slot: "body", name: ["Dungarees", "سالوبيت"], need: 1, soft: true, bits: [["M-40-58C-34-50-28-46-22-44C-22-44-16-46-16-46C-24-50-30-56-34-62ZM40-58C34-50 28-46 22-44C22-44 16-46 16-46C24-50 30-56 34-62Z", "#d9673a"], ["M-45-42C-40-20-28-10 0-10S40-20 45-42C38-36 30-33 24-32C24-38 24-42 23-46C10-43-10-43-23-46C-24-42-24-38-24-32-30-33-38-36-45-42Z", "#f0834f"], ["M-11-34C-4-32 4-32 11-34C11-28 9-23 0-22-9-23-11-28-11-34Z", "#d9673a"]] },
  tutu: { slot: "body", name: ["Tutu", "تنورة باليه"], need: 9, bits: [["M-44-44Q0-28 44-44L62-22Q54-10 44-19 36-6 25-14 14-2 0-12-14-2-25-14-36-6-44-19-54-10-62-22Z", ROSE], ["M-45-47Q0-29 45-47L43-38Q0-21-43-38Z", "#ff7d97"]] },
  kit: { slot: "body", name: ["Football shirt", "قميص كرة"], need: 11, soft: true, bits: [[SHIRT, LEAF], ["M-13-40C-6-39 6-39 13-40C13-28 12-18 11-10.5 4-10-4-10-11-10.5-12-18-13-28-13-40Z", SNOW]] },
  hoodie: { slot: "body", name: ["Hoodie", "هودي"], need: 15, soft: true, bits: [["M-47-60C-30-42-14-38 0-38S30-42 47-60C47-21 31-9 0-9S-47-21-47-60Z", PLUM], ["M-20-24C-10-22 10-22 20-24C22-18 22-14 20-12 8-10-8-10-20-12-22-14-22-18-20-24Z", "#5b3ca3"], ["M-9-38C-9-33-10-30-9-28", SNOW, 3], ["M9-38C9-33 10-30 9-28", SNOW, 3]] },
  pyjamas: { slot: "body", name: ["Pyjamas", "بيجاما"], need: 5, soft: true, bits: [[SHIRT, "#8fb4ff"], [[[-30, -36], [-20, -20], [22, -20], [31, -36], [-10, -31], [12, -31]].map(([x, y]) => `M${x - 3.5} ${y}C${x - 3.5} ${y - 4.7} ${x + 3.5} ${y - 4.7} ${x + 3.5} ${y}S${x - 3.5} ${y + 4.7} ${x - 3.5} ${y}Z`).join(""), SNOW], ["M0-38C0-30 0-20 0-10", SNOW, 3]] },
  bee: { slot: "body", name: ["Bee", "نحلة"], need: 22, soft: true, back: [["M-34-60C-60-92-86-78-76-56-70-44-48-44-34-50ZM34-60C60-92 86-78 76-56 70-44 48-44 34-50Z", "#dfe9ff"]], bits: [[SHIRT, "#ffc531"], ["M-45-44C-30-34-14-31 0-31S30-34 45-44C44-39 43-36 41-33 28-25 14-23 0-23S-28-25-41-33C-43-36-44-39-45-44Z", INK], ["M-33-21C-22-17-12-16 0-16S22-17 33-21C24-12 12-10 0-10S-24-12-33-21Z", INK]] },
  wings: { slot: "body", name: ["A wing each", "جناحان لاثنين"], need: "two", back: [["M-30-62C-54-98-92-88-88-66-94-54-84-46-78-46-74-34-52-32-32-42ZM30-62C54-98 92-88 88-66 94-54 84-46 78-46 74-34 52-32 32-42Z", SNOW], ["M-40-58C-56-74-72-72-76-64M40-58C56-74 72-72 76-64", "#cfdcf5", 4]], bits: [[heart(0, -28, 0.95), SNOW]] },
  cape: { slot: "body", name: ["Hero cape", "عباءة البطل"], need: 20, back: [["M-38-66Q-74-34-68-4-52-14-34-6-16-14 0-6 16-14 34-6 52-14 68-4 74-34 38-66Z", RED]], bits: [["M-46-60Q0-32 46-60L45-50Q0-22-45-50Z", RED], [dot(0, -40, 7), SUN]] },
  apron: { slot: "body", name: ["Apron", "مريلة"], need: 13, soft: true, bits: [["M-28-48C-14-43 14-43 28-48C30-40 36-34 42-32C36-16 22-10 0-10S-36-16-42-32C-36-34-30-40-28-48Z", CREAM], ["M-14-28C-6-26 6-26 14-28C14-20 10-16 0-16-10-16-14-20-14-28Z", MINT]] },
  aloha: { slot: "body", name: ["Holiday shirt", "قميص العطلة"], need: "trip", soft: true, bits: [[SHIRT, "#18a3b8"], ["M-7-39C-4-34-2-32 0-30C2-32 4-34 7-39Z", CREAM], [[[-30, -34], [-14, -22], [16, -26], [32, -36]].map(([x, y]) => `M${x - 6} ${y}C${x - 6} ${y - 8} ${x + 6} ${y - 8} ${x + 6} ${y}S${x - 6} ${y + 8} ${x - 6} ${y}Z`).join(""), SUN]] },
  suit: { slot: "body", name: ["Wedding suit", "بدلة العرس"], need: "wedding", soft: true, bits: [["M-47-58C-30-44-14-39 0-39S30-44 47-58C47-21 31-9 0-9S-47-21-47-58Z", INK], ["M-17-44C-10-41 10-41 17-44C12-34 6-26 0-20-6-26-12-34-17-44Z", SNOW], ["M-26-49C-22-46-18-44-15-43C-10-34-6-26 0-20C-8-22-20-32-26-49ZM26-49C22-46 18-44 15-43C10-34 6-26 0-20C8-22 20-32 26-49Z", NAVY]] },
  gown: { slot: "body", name: ["Wedding gown", "فستان العرس"], need: "wedding", bits: [["M-45-50Q-22-36 0-42 22-36 45-50 46-34 64-6 54-1 43-7 32 0 21-6 11 1 0-5-11 1-21-6-32 0-43-7-54-1-64-6-46-34-45-50Z", SNOW], ["M-45-38Q0-20 45-38L46-32Q0-13-46-32Z", ROSE], ...bloom(0, -25, 4.5, RED)] },
} as const satisfies Record<string, Piece>;
export type PieceId = keyof typeof PIECES;
export const pieceOf = (id: string | undefined): Piece | undefined => (id && Object.hasOwn(PIECES, id) ? PIECES[id as PieceId] : undefined);
export const piecesFor = (slot: Slot): PieceId[] => (Object.keys(PIECES) as PieceId[]).filter((id) => PIECES[id].slot === slot).sort((a, b) => order(PIECES[a].need) - order(PIECES[b].need));
const order = (n: Need) => (n === "two" ? 999 : n === "wedding" ? 1000 : n === "trip" ? 1001 : n);

/** Opens for good once it opened: flowers don't wilt, and the wedding only comes closer. */
export type Have = { flowers: number; daysLeft: number; trip: boolean; /** Days on which both did a habit they share. */ both: number };
export const BOTH_DAYS = 7;
export const isOpen = (need: Need, h: Have): boolean => (need === "wedding" ? h.daysLeft <= 30 : need === "trip" ? h.trip : need === "two" ? h.both >= BOTH_DAYS : h.flowers >= need);
/** How many pieces are open, and the next one the garden will bring. */
export function nextPiece(h: Have): { open: number; all: number; next: PieceId | null; more: number } {
  const ids = Object.keys(PIECES) as PieceId[], open = ids.filter((id) => isOpen(PIECES[id].need, h)).length;
  const next = ids.filter((id) => typeof PIECES[id].need === "number" && (PIECES[id].need as number) > h.flowers).sort((a, b) => order(PIECES[a].need) - order(PIECES[b].need))[0] ?? null;
  return { open, all: ids.length, next, more: next ? (PIECES[next].need as number) - h.flowers : 0 };
}

// ------------------------------------------------------------------ what they have on right now
const NONE: Wear = {};
let worn: Record<Role, Wear> = { bride: NONE, groom: NONE };
const subs = new Set<() => void>();
export const wornBy = (role: Role): Wear => worn[role];
export function setWorn(next: Partial<Record<Role, Wear>>): void {
  const same = (a: Wear, b: Wear) => SLOTS.every((s) => a[s] === b[s]);
  const now = { bride: next.bride ?? NONE, groom: next.groom ?? NONE };
  if (same(now.bride, worn.bride) && same(now.groom, worn.groom)) return;
  worn = now;
  subs.forEach((f) => f());
}
export const useWorn = (role: Role): Wear => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => worn[role], () => NONE);
/** Asleep, a nightcap takes the place of the hat, and glasses come off. */
export const asleepIn = (w: Wear): Wear => ({ ...w, hat: "nightcap", face: undefined });
