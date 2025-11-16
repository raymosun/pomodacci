import { useRef, useLayoutEffect } from "react";

interface AnimatedSwapProps {
  value: string;
  className?: string;
}

// Animated swap for small text values that "fall away" with path + independent sway
export default function AnimatedSwap({ value, className }: AnimatedSwapProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prevRef = useRef<string>(value);

  useLayoutEffect(() => {
    const host = ref.current;
    if (!host) return;
    if (value !== prevRef.current) {
      const isPlaceholder = (text: string) => text.includes("--");
      const rect = host.getBoundingClientRect();
      const dy = Math.max(260, Math.round(rect.height * 3 + 120));
      const placeholder = isPlaceholder(prevRef.current);

      let leaving: HTMLSpanElement;
      let cleanupMs = 2200;
      if (placeholder) {
        const dropDy = Math.max(40, Math.round(rect.height + 20));
        const dropMs = 180 + Math.round(Math.random() * 140);
        leaving = document.createElement("span");
        leaving.className = "swap-leaving-drop";
        leaving.style.setProperty("--dy", `${dropDy}px`);
        leaving.style.setProperty("--drop-ms", `${dropMs}ms`);
        leaving.setAttribute("data-drop-ms", String(dropMs));
        leaving.textContent = prevRef.current;
        cleanupMs = dropMs + 120;
      } else {
        const dx = Math.round(220 + Math.random() * 200);
        const v = 110 + Math.random() * 10;
        const pathMs = Math.max(
          1800,
          Math.min(8000, Math.round((Math.hypot(dx, dy) / v) * 1000))
        );
        const swayMs = 5000;
        const rot = 6 + Math.random() * 6;
        const swayPx = 10 + Math.random() * 8;
        leaving = document.createElement("span");
        leaving.className = "swap-leaving";
        leaving.style.setProperty("--dx", `${dx}px`);
        leaving.style.setProperty("--dy", `${dy}px`);
        leaving.style.setProperty("--path-ms", `${pathMs}ms`);
        cleanupMs = pathMs + 120;
        const leaf = document.createElement("span");
        leaf.className = "swap-leaf";
        leaf.style.setProperty("--sway-ms", `${swayMs}ms`);
        leaf.style.setProperty("--sway", `${Math.round(swayPx)}px`);
        leaf.style.setProperty("--rot", `${rot}deg`);
        leaf.textContent = prevRef.current;
        leaving.appendChild(leaf);
      }

      leaving.style.visibility = "hidden";
      const anchorRight = host.classList.contains("swap-right");
      if (anchorRight) {
        leaving.style.setProperty("left", "auto");
        leaving.style.setProperty("right", "0");
      }
      host.appendChild(leaving);

      const currentEl = host.querySelector(
        ".swap-current"
      ) as HTMLElement | null;
      const newWidth = currentEl ? currentEl.offsetWidth : rect.width;
      const newHeight = currentEl ? currentEl.offsetHeight : rect.height;
      host.style.width = `${newWidth}px`;
      host.style.height = `${newHeight}px`;
      leaving.style.visibility = "";

      host.classList.add("entering");
      const enterTimer = window.setTimeout(() => {
        host.classList.remove("entering");
      }, 350);

      const cleanup = window.setTimeout(() => {
        try {
          host.removeChild(leaving);
          host.style.width = "";
          host.style.height = "";
        } catch {
          // element may already be removed; ignore
        }
      }, cleanupMs);

      prevRef.current = value;
      return () => {
        window.clearTimeout(cleanup);
        window.clearTimeout(enterTimer);
      };
    }
  }, [value]);

  return (
    <span ref={ref} className={`swap ${className ?? ""}`}>
      <span className="swap-current">{value}</span>
    </span>
  );
}
