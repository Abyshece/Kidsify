// The picture behind the glass. Each moment has a scene: a sky, hills and things in the air.
// It has clear edges on purpose: glass only looks like glass when there is something to bend.

export type Scene = "clouds" | "bubbles" | "confetti" | "hearts" | "stars" | "snow" | "bats" | "lanterns";
export type Look = {
  sky: [string, string];
  hills: [string, string];
  /** sun or moon, and its glow */
  orb: string;
  scene: Scene;
  /** light text on dark ground */
  night?: true;
};

export const LOOKS = {
  day: { sky: ["#8fd0ff", "#e6f6ff"], hills: ["#a5e08a", "#74c86f"], orb: "#ffd95c", scene: "clouds" },
  sunrise: { sky: ["#ffcf8a", "#fff3dc"], hills: ["#ffc07a", "#ff9f6b"], orb: "#ffe27a", scene: "clouds" },
  meadow: { sky: ["#a4e3ff", "#eefce4"], hills: ["#9fdf7a", "#5fc169"], orb: "#ffdc62", scene: "clouds" },
  water: { sky: ["#a8ecf5", "#e9fbff"], hills: ["#7fdcec", "#4cc3de"], orb: "#ffffff", scene: "bubbles" },
  party: { sky: ["#ffc2e2", "#fff0dc"], hills: ["#ffb37a", "#ff86b0"], orb: "#ffe27a", scene: "confetti" },
  hearts: { sky: ["#ffcfdc", "#fff4f2"], hills: ["#ffb9c9", "#ff9db4"], orb: "#fff1b8", scene: "hearts" },
  lilac: { sky: ["#d5c8ff", "#f6f1ff"], hills: ["#bfb0ff", "#9f8cf5"], orb: "#ffe48f", scene: "confetti" },
  winter: { sky: ["#b4d8f7", "#eef7ff"], hills: ["#ffffff", "#dcebf8"], orb: "#fff6d8", scene: "snow" },
  night: { sky: ["#101a4a", "#33408c"], hills: ["#2a3578", "#1c2559"], orb: "#ffe9a8", scene: "stars", night: true },
  spooky: { sky: ["#2a1a5e", "#7a3f8f"], hills: ["#43287a", "#2b1857"], orb: "#ffb65c", scene: "bats", night: true },
  lantern: { sky: ["#1b2358", "#6a4a86"], hills: ["#3a3472", "#262454"], orb: "#ffe9a8", scene: "lanterns", night: true },
} satisfies Record<string, Look>;

export type LookName = keyof typeof LOOKS;
export const isNight = (look: LookName) => "night" in LOOKS[look];
