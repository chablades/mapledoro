"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { AppTheme } from "./themes";
import { MODAL_OPENED_EVENT } from "./ModalShell";

const EDGE_MARGIN = 8;
const GAP = 6;

function isHoverCapable(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/**
 * Wraps children with a name bubble that shows on hover (desktop), tap (touch), or keyboard
 * focus. Replaces the native `title` attribute, which only works on hover and is unreachable
 * on touch. Rendered via a portal to document.body (position: fixed) rather than position:
 * absolute within the page flow -- any ancestor with overflow other than "visible" (e.g.
 * .profile-binder's intentional overflow:hidden for its height-pinning trick, see
 * CharacterSetupFlow.styles.ts) silently clips an absolutely-positioned bubble. InfoTooltip.tsx
 * hit the same class of bug earlier and uses the same fix.
 */
export default function HoverTooltip({ label, theme, style, className, children }: {
  label: ReactNode;
  theme: AppTheme;
  style?: CSSProperties;
  className?: string;
  children: ReactNode;
}) {
  const [hoverOpen, setHoverOpen] = useState(false);
  const [clickOpen, setClickOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);
  const [shiftX, setShiftX] = useState(0);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const open = hoverOpen || clickOpen || focusOpen;

  // Anchored via `bottom` (distance from the viewport's bottom edge) rather than `top`, so the
  // browser positions the bubble correctly on its very first paint without JS already knowing
  // the bubble's own (not-yet-measured) height.
  const place = useCallback(() => {
    const wrapper = ref.current;
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    setPos({ left: rect.left + rect.width / 2, bottom: window.innerHeight - rect.top + GAP });
    // A native <dialog> opened via showModal() renders in the browser's top layer, which sits
    // above all regular DOM content -- a bubble portaled to document.body (this component's
    // usual target, chosen to escape overflow:hidden ancestors) would render behind the dialog
    // regardless of z-index. Portaling into the dialog itself keeps the bubble in that same
    // top layer, where z-index (hover-tip-bubble's 400 in globals.css) works again.
    setPortalTarget(wrapper.closest("dialog"));
  }, []);

  // Horizontal viewport-edge clamp -- needs the bubble's actual width, so it can only run once
  // the bubble has mounted and been measured (mirrors the old recenter()'s shiftX math).
  const clamp = useCallback(() => {
    const bubble = bubbleRef.current;
    if (!bubble || !pos) return;
    const bubbleWidth = bubble.offsetWidth;
    const naturalLeft = pos.left - bubbleWidth / 2;
    const naturalRight = pos.left + bubbleWidth / 2;
    if (naturalLeft < EDGE_MARGIN) setShiftX(EDGE_MARGIN - naturalLeft);
    else if (naturalRight > window.innerWidth - EDGE_MARGIN) setShiftX(window.innerWidth - EDGE_MARGIN - naturalRight);
    else setShiftX(0);
  }, [pos]);

  useEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (open && pos) clamp();
  }, [open, pos, clamp]);

  useEffect(() => {
    if (!clickOpen) return;
    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      if (bubbleRef.current?.contains(target)) return;
      setClickOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [clickOpen]);

  const closeAll = useCallback(() => {
    setHoverOpen(false);
    setClickOpen(false);
    setFocusOpen(false);
  }, []);

  // Position is computed once per open rather than tracked live, so letting the page scroll
  // under a `fixed` bubble would visibly detach it from its trigger -- close instead (same
  // tradeoff InfoTooltip makes).
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", closeAll, true);
    return () => window.removeEventListener("scroll", closeAll, true);
  }, [open, closeAll]);

  // A trigger whose own click opens a ModalShell dialog (rather than navigating elsewhere,
  // which would unmount this component and clear its state for free) goes inert once
  // showModal() runs -- it stops receiving the mouse/focus events this component would
  // otherwise rely on to close itself, including its own clickOpen toggle from that same
  // click. ModalShell broadcasts this event right as it opens so the bubble doesn't linger
  // stuck floating over the modal.
  useEffect(() => {
    if (!open) return;
    window.addEventListener(MODAL_OPENED_EVENT, closeAll);
    return () => window.removeEventListener(MODAL_OPENED_EVENT, closeAll);
  }, [open, closeAll]);

  return (
    // This wraps arbitrary children — sometimes a real interactive control (which already
    // exposes this label via its own aria-label), sometimes a purely decorative icon with
    // nothing focusable inside. Neither a real <button> (would nest inside an existing
    // button in some call sites) nor an onKeyDown equivalent (would double-fire alongside
    // the inner control's own Enter-activated click, canceling the toggle out) is safe
    // here. Keyboard visibility is instead handled by onFocus/onBlur below, which reveal
    // the bubble whenever a focusable descendant gains focus, with no risk of double-
    // toggling since it doesn't touch click logic.
    // react-doctor-disable-next-line no-static-element-interactions, click-events-have-key-events
    <div
      role="presentation"
      ref={ref}
      className={className ? `hover-tip ${className}` : "hover-tip"}
      style={style}
      // clickOpen only toggles on touch (not hover-capable) devices, where a tap is the only
      // way to reveal the bubble at all -- on a hover-capable device, hover already shows/
      // hides it correctly as the pointer moves, so a click on a wrapped <button> (e.g. a
      // Buffs setup tile) shouldn't touch tooltip visibility at all while the mouse is still
      // over it. This used to also force-close hoverOpen/focusOpen on every click, added for
      // the case where the wrapped control's click opens a native <dialog> (which goes inert
      // and stops delivering further mouse events, so hoverOpen would otherwise freeze true)
      // -- but that case is already handled precisely by the MODAL_OPENED_EVENT listener
      // below, and the blanket reset here was firing on every ordinary click too, closing the
      // bubble even while the mouse was still genuinely hovering.
      //
      // On touch, a tap on a wrapped REAL control (a Buffs tile's <button>, the Link Skills
      // max button, an edit pencil, etc.) skips the clickOpen toggle entirely -- that control
      // already has its own immediate, visible action, and its aria-label already carries
      // this same name for assistive tech, so popping a tooltip bubble on top of it is pure
      // friction: the bubble then sits there with no hover-driven way to dismiss it on touch,
      // forcing an extra tap elsewhere just to see the screen again. A purely decorative
      // child (no real control inside) still needs tap-to-reveal, since touch has no hover
      // equivalent to show its label any other way.
      onClick={(e) => {
        if (isHoverCapable()) return;
        const target = e.target as HTMLElement;
        if (target.closest("button, a, input, select, textarea, [role='button']")) return;
        setClickOpen((o) => !o);
      }}
      onMouseEnter={() => { if (isHoverCapable()) setHoverOpen(true); }}
      onMouseLeave={() => { if (isHoverCapable()) setHoverOpen(false); }}
      // Keyboard-only, via the browser's own focus-visible heuristic -- a mouse click on a
      // wrapped <button> (e.g. a Buffs setup tile) also fires a native focus event, and
      // without this check that focus would latch focusOpen true with no mouseleave ever
      // able to clear it, keeping the bubble stuck open after the pointer moves away.
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setFocusOpen(true); }}
      onBlur={(e) => {
        if (ref.current && e.relatedTarget instanceof Node && ref.current.contains(e.relatedTarget)) return;
        setFocusOpen(false);
      }}
    >
      {children}
      {/* A null label keeps the wrapper but shows nothing, for a control that only sometimes has
          a hint and must keep the same tree either way (so typing into it never remounts it). */}
      {open && pos && label !== null && typeof document !== "undefined" && createPortal(
        <div
          ref={bubbleRef}
          className="hover-tip-bubble"
          style={{
            left: pos.left,
            bottom: pos.bottom,
            transform: `translateX(calc(-50% + ${shiftX}px))`,
            background: theme.panel,
            color: theme.text,
            border: `1px solid ${theme.border}`,
          }}
        >
          {label}
        </div>,
        portalTarget ?? document.body,
      )}
    </div>
  );
}
