import { useEffect, useRef, useState } from "react";

interface FlipSignProps {
  label: string;
  reverseNonce?: number; // increments to force a one-time opposite direction flip
}

type Variant = "work" | "break" | "ready";

// Two-face vertical flip sign that always rotates in the same (backward) direction
export default function FlipSign({ label, reverseNonce }: FlipSignProps) {
  const [frontText, setFrontText] = useState(label);
  const [backText, setBackText] = useState("");
  const [frontVar, setFrontVar] = useState<Variant>(
    label.includes("Work")
      ? "work"
      : label.includes("Break")
      ? "break"
      : "ready"
  );
  const [backVar, setBackVar] = useState<Variant>("ready");
  const [flipCount, setFlipCount] = useState(0); // parity: even -> front visible
  const [degrees, setDegrees] = useState(0); // cumulative rotation degrees
  const first = useRef(true);
  const prevLabelRef = useRef(label);
  const prevReverseRef = useRef(reverseNonce);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      prevLabelRef.current = label;
      prevReverseRef.current = reverseNonce;
      return;
    }
    const labelChanged = label !== prevLabelRef.current;
    const reverseChanged = reverseNonce !== prevReverseRef.current;
    if (!labelChanged && !reverseChanged) return;
    const nextVar: Variant = label.includes("Work")
      ? "work"
      : label.includes("Break")
      ? "break"
      : "ready";
    const showingFront = flipCount % 2 === 0;
    const shouldReverse = !!reverseChanged; // reverse only for forced reset trigger
    const raf = requestAnimationFrame(() => {
      // Update hidden face (or front if showing back) with current label
      if (showingFront) {
        setBackText(label);
        setBackVar(nextVar);
      } else {
        setFrontText(label);
        setFrontVar(nextVar);
      }
      // Apply rotation delta: normal = -180, reverse = +180
      setDegrees((d) => d + (shouldReverse ? 180 : -180));
      setFlipCount((c) => c + 1);
      prevLabelRef.current = label;
      prevReverseRef.current = reverseNonce;
    });
    return () => cancelAnimationFrame(raf);
  }, [label, reverseNonce, flipCount]);

  return (
    <div className="flip-scene" aria-live="polite">
      <div className="flip-card" style={{ transform: `rotateX(${degrees}deg)` }}>
        <div className={`flip-face flip-front ${frontVar}`}>{frontText}</div>
        <div className={`flip-face flip-back ${backVar}`}>{backText}</div>
      </div>
    </div>
  );
}
