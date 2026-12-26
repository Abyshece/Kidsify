import type { ArtName } from "./art";
import { stickers } from "./local";

export const STICKERS = [
  "rocket", "panda", "strawberry", "dolphin", "castle", "ladybug", "icecream", "train", "fox", "sunflower", "octopus", "balloon",
  "giraffe", "donut", "boat", "tiger", "kite", "turtle", "cupcake", "ufo", "koala", "flower", "shark", "circus",
  "squirrel", "lollipop", "bee", "snowman", "horse", "ferris", "hedgehog", "dragon", "fish", "ball", "palm", "alien",
] as const satisfies ArtName[];

/** A new sticker: one that is still missing, or any when the book is full. */
export function winSticker(): ArtName {
  const have = stickers.get();
  const missing = STICKERS.filter((s) => !have.includes(s));
  const from = missing.length ? missing : STICKERS;
  const won = from[Math.floor(Math.random() * from.length)];
  stickers.set([...have, won]);
  return won;
}
