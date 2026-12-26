import type { ArtName } from "@/lib/art";

/** A small 3D picture. They weigh about 5 KB each, so there is nothing for an image server to do. */
export function Art({ name, className = "", lazy }: { name: ArtName; className?: string; lazy?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- see above
  return <img src={`/art/${name}.webp`} alt="" width={256} height={256} loading={lazy ? "lazy" : undefined} decoding="async" draggable={false} className={`art ${className}`} />;
}
