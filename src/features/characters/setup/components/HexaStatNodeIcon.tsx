"use client";

import { useRef } from "react";
import Image from "next/image";
import { resourceImageUrl } from "../../../../lib/mapleResource";
import { theme } from "../../../../components/themes";

// A missing/failed icon falls back to the 1-based slot number rather than the shared
// "HEXA Stat" name's initial (all 3 nodes share that prefix, so a letter wouldn't
// distinguish them) or a bare broken-image glyph.
export function HexaStatNodeIcon({ id, slot, size = 28, disabled = false }: {
  id: string; slot: number; size?: number; disabled?: boolean;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const src = resourceImageUrl("hexa-skill", id, disabled ? "iconDisabled.png" : "icon.png");
  return (
    <>
      <div ref={wrapperRef} style={{ flexShrink: 0 }}>
        <Image src={src} alt={`HEXA Stat ${slot}`} width={size} height={size} unoptimized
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
        {slot}
      </div>
    </>
  );
}
