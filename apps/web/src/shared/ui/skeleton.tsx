import type { SkeletonProps } from "./types.ts";
import "./skeleton.css";

export function Skeleton({ className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={className ? "skeleton " + className : "skeleton"}
    />
  );
}
