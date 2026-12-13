import React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("w-5 h-5 shrink-0", className)}
    >
      {/* Minimalist capsule shell with gentle hourglass waist */}
      <path
        d="M8.5 7.5C8.5 4.74 10.96 2.5 14 2.5C17.04 2.5 19.5 4.74 19.5 7.5C19.5 10.6 17.2 12.2 15.8 14C17.2 15.8 19.5 17.4 19.5 20.5C19.5 23.26 17.04 25.5 14 25.5C10.96 25.5 8.5 23.26 8.5 20.5C8.5 17.4 10.8 15.8 12.2 14C10.8 12.2 8.5 10.6 8.5 7.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Horizon line & tiny preserved grain */}
      <path
        d="M11 14H17"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.45"
      />
      <circle cx="14" cy="20.2" r="1.4" fill="var(--tc-accent)" />
    </svg>
  );
}
