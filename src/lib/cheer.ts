// A tap on the bear or on an instrument makes the bear jump. This goes past React on purpose:
// children tap fast, and nothing on the screen has to be worked out again for it.

import type { ArtName } from "./art";

const bears = new Set<(art: ArtName) => void>();

export function cheer(art: ArtName) {
  for (const jump of bears) jump(art);
}
export function onCheer(jump: (art: ArtName) => void) {
  bears.add(jump);
  return () => {
    bears.delete(jump);
  };
}
