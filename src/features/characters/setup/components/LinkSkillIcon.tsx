"use client";

import { useRef } from "react";
import Image from "next/image";
import { resourceImageUrl } from "../../../../lib/mapleResource";
import { theme } from "../../../../components/themes";

// The Link Skills step and LegionPanel's Link Skills cards and chips both draw this.
export function LinkSkillIcon({ iconId, name, size = 32 }: { iconId: string; name: string; size?: number }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={wrapperRef} style={{ flexShrink: 0 }}>
        <Image
          src={resourceImageUrl("skill", iconId, "icon.png")}
          alt={name}
          width={size}
          height={size}
          unoptimized
          onError={() => {
            if (wrapperRef.current) wrapperRef.current.style.display = "none";
            if (fallbackRef.current) fallbackRef.current.style.display = "flex";
          }}
          style={{ borderRadius: "6px", display: "block" }}
        />
      </div>
      <div ref={fallbackRef} style={{
        display: "none", alignItems: "center", justifyContent: "center", width: size, height: size,
        borderRadius: "6px", flexShrink: 0, fontWeight: 800, fontSize: Math.max(12, size * 0.35),
        background: "rgba(127,127,127,0.18)", color: theme.muted,
      }}>
        {name.match(/[a-zA-Z0-9]/)?.[0] ?? "?"}
      </div>
    </>
  );
}
