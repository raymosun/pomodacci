import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import "./App.css";
import AnimatedSwap from "./components/AnimatedSwap";
import FlipSign from "./components/FlipSign";
import {
  Minus,
  Plus,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Volume2,
  Volume1,
  VolumeX,
} from "lucide-react";
import {
  playFinishSound,
  playStartChime,
  playPauseChime,
  playResetChime,
  setMasterVolume,
} from "./sound";

type SessionType = "work" | "break";

function App() {
  // Settings
  const [maxWorkMinutes, setMaxWorkMinutes] = useState(25);
  const [maxBreakMinutes, setMaxBreakMinutes] = useState(5);
  const [isConfigured, setIsConfigured] = useState(false);

  // Timer state
  const [sessionType, setSessionType] = useState<SessionType>("work");
  // Visual session type for the progress bar color; may lag logical session during fades
  const [barSessionType, setBarSessionType] = useState<SessionType>("work");
  const [timeLeft, setTimeLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [fibIndex, setFibIndex] = useState(0);
  const [initialFibIndex, setInitialFibIndex] = useState(0);
  const [startIndex, setStartIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  // Signal to FlipSign to perform a one-time reverse-direction flip
  const [reverseNonce, setReverseNonce] = useState(0);
  const sliderTrackRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  // Minimal timing state to center a short motion window around each second tick
  const lastTickAtRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const prevTimeLeftRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const fadingRef = useRef<boolean>(false);
  // Track if the progress bar has ever been shown this run (for initial fade-in)
  // When switching sessions, keep the bar hidden until the first tick reveal
  const holdRevealRef = useRef<boolean>(false);
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = localStorage.getItem("pomodacci_volume");
      if (saved !== null) {
        const v = Math.max(0, Math.min(100, Number(saved)));
        // initialize master volume immediately
        setMasterVolume(v / 100);
        return v;
      }
    } catch {
      // localStorage unavailable (e.g., privacy mode)
    }
    return 50;
  });
  const [isMuted, setIsMuted] = useState(false);
  const volumeBeforeMuteRef = useRef<number>(50);

  const toggleMute = useCallback(() => {
    if (isMuted) {
      // Unmute: restore previous volume
      setVolume(volumeBeforeMuteRef.current);
      setIsMuted(false);
    } else {
      // Mute: save current volume and set to 0
      volumeBeforeMuteRef.current = volume;
      setVolume(0);
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  useEffect(() => {
    // Map slider so 50% corresponds to the old 100% baseline
    setMasterVolume(volume / 50);
    try {
      localStorage.setItem("pomodacci_volume", String(volume));
    } catch {
      // ignore persistence errors
    }
  }, [volume]);

  // Fibonacci sequence
  const [fibSequence, setFibSequence] = useState<number[]>([1, 1]);

  // Generate Fibonacci sequence up to max values
  const generateFibSequence = (maxWork: number, maxBreak: number) => {
    const fib = [1, 1];
    const maxVal = Math.max(maxWork, maxBreak);

    while (true) {
      const next = fib[fib.length - 1] + fib[fib.length - 2];
      if (next > maxVal) break;
      fib.push(next);
    }

    // Add the max values themselves if not already in sequence
    if (fib[fib.length - 1] < maxWork) {
      fib.push(maxWork);
    }
    if (fib[fib.length - 1] < maxBreak && maxBreak !== maxWork) {
      fib.push(maxBreak);
    }

    return fib;
  };

  // Choices available for starting length (recompute live with settings)
  const fibChoices = useMemo(
    () => generateFibSequence(maxWorkMinutes, maxBreakMinutes),
    [maxWorkMinutes, maxBreakMinutes]
  );

  // Effective (clamped) start index derived from current choices
  const effectiveStartIndex = useMemo(
    () => Math.min(startIndex, Math.max(0, fibChoices.length - 1)),
    [startIndex, fibChoices.length]
  );

  // Build non-linear slider positions based on differences
  const sliderPositions = useMemo(() => {
    if (fibChoices.length === 0) return { positions: [0], totalWeight: 1 };
    const weights: number[] = [];
    for (let i = 0; i < fibChoices.length - 1; i++) {
      const diff = fibChoices[i + 1] - fibChoices[i];
      weights.push(Math.max(1, diff));
    }
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    const positions: number[] = [0];
    let acc = 0;
    for (let i = 0; i < weights.length; i++) {
      acc += weights[i];
      positions.push((acc / totalWeight) * 100);
    }
    return { positions, totalWeight };
  }, [fibChoices]);

  // Intentionally no click-to-set on track; only dragging the knob changes value

  // Dragging support
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const positionsRef = useRef<number[]>(sliderPositions.positions);
  const isConfiguredRef = useRef(isConfigured);

  useEffect(() => {
    positionsRef.current = sliderPositions.positions;
  }, [sliderPositions]);

  useEffect(() => {
    isConfiguredRef.current = isConfigured;
  }, [isConfigured]);

  const getNearestIndexFromClientX = (clientX: number) => {
    const el = sliderTrackRef.current;
    if (!el) return startIndex;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const pct = (x / rect.width) * 100;
    const positions = positionsRef.current;
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < positions.length; i++) {
      const d = Math.abs(positions[i] - pct);
      if (d < best) {
        best = d;
        nearest = i;
      }
    }
    return nearest;
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (!draggingRef.current || isConfiguredRef.current) return;
    if (pointerIdRef.current !== null && ev.pointerId !== pointerIdRef.current)
      return;
    setStartIndex(getNearestIndexFromClientX(ev.clientX));
  };

  const endDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    pointerIdRef.current = null;
    setIsDragging(false);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", endDrag);
  };

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isConfiguredRef.current) return;
    draggingRef.current = true;
    pointerIdRef.current = e.pointerId;
    setIsDragging(true);
    // Use pointer capture to keep dragging even if pointer leaves the thumb
    if (
      typeof (e.currentTarget as HTMLDivElement).setPointerCapture ===
      "function"
    ) {
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    }
    setStartIndex(getNearestIndexFromClientX(e.clientX));
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  };

  // Cleanup on unmount just in case
  // Note: listeners are attached during drag and removed on endDrag

  // Get current session duration based on Fibonacci sequence
  const getCurrentDuration = () => {
    const sequence = fibSequence;
    const index = Math.min(fibIndex, sequence.length - 1);
    const fibValue = sequence[index];
    if (sessionType === "work") {
      return Math.min(fibValue, maxWorkMinutes);
    } else {
      return Math.min(fibValue, maxBreakMinutes);
    }
  };

  // Drive progress bar with a simple per-second animation:
  // - On each tick, schedule a short motion window (e.g., 400ms) centered on the tick.
  // - On first reveal (after Start or Switch), fade opacity in on the first tick.
  useEffect(() => {
    const bar = progressRef.current;
    if (!bar) return;

    // Clear any pending per-tick animation timer on re-run
    if (animTimerRef.current !== null) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }

    // No separate cap; width represents true progress

    // Helper to compute total seconds for current session
    const sequence = fibSequence;
    const index = Math.min(fibIndex, sequence.length - 1);
    const fibValue = sequence[index];
    const minutes =
      sessionType === "work"
        ? Math.min(fibValue, maxWorkMinutes)
        : Math.min(fibValue, maxBreakMinutes);
    const totalSeconds = minutes * 60;

    // Not configured: reset and bail
    if (!isConfigured || totalSeconds <= 0) {
      bar.style.transition = "none";
      bar.style.width = "0%";
      bar.style.opacity = "0";
      // Ensure any min-cap visual is removed
      bar.classList.remove("min-cap");
      prevTimeLeftRef.current = timeLeft;
      fadingRef.current = false;
      lastTickAtRef.current = null;
      return;
    }

    const elapsed = Math.max(
      0,
      Math.min(totalSeconds, totalSeconds - timeLeft)
    );
    const pctNow = (elapsed / totalSeconds) * 100;
    const pctNext = (Math.min(elapsed + 1, totalSeconds) / totalSeconds) * 100;

    // Motion timing constants (used both for scheduling and to detect trailing windows)
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motionMs = prefersReduced ? 0 : 400;
    const tickMs = 1000;
    const peakFrac = 0.5; // symmetric ease, peak velocity at tick
    const easing = prefersReduced ? "linear" : "cubic-bezier(0.42, 0, 0.58, 1)";

    // If the previous tick's window is still running, don't snap and cut it off
    const prevTickAt = lastTickAtRef.current;
    const nowTs = performance.now();
    const prevWindowEnd =
      prevTickAt === null
        ? -Infinity
        : prevTickAt + (tickMs + motionMs * (1 - peakFrac));
    const inPrevWindow = nowTs < prevWindowEnd;

    // Snap width to current progress when not fading and not mid-window (no transition)
    // But while preparing the first reveal (opacity 0 / holdReveal), preserve the preset first-tick width
    const suppressSnap = bar.style.opacity === "0" || holdRevealRef.current;
    if (!fadingRef.current && !inPrevWindow && !suppressSnap) {
      bar.style.transition = "opacity 0ms, width 0ms";
      bar.style.width = `${pctNow}%`;
    }

    // If not running or at 0s left, no animation
    if (!isRunning || timeLeft <= 0) {
      prevTimeLeftRef.current = timeLeft;
      // Keep fading state unchanged here (it may be mid-fade on switch)
      return;
    }

    // Determine if this effect run corresponds to a tick (timeLeft changed)
    const prevTL = prevTimeLeftRef.current;
    const isTick = prevTL !== null && prevTL !== timeLeft;
    prevTimeLeftRef.current = timeLeft;
    // Centered motion window scheduling
    // (timing constants defined above)

    if (isTick || lastTickAtRef.current === null) {
      lastTickAtRef.current = performance.now();
    }

    // No special-case: first reveal will be centered with the same motion window as width

    const lastTickAt = lastTickAtRef.current ?? performance.now();
    const startAt = lastTickAt + (tickMs - motionMs * peakFrac); // begins before next tick
    const endAt = startAt + motionMs;
    const now = performance.now();
    const delay = Math.max(0, Math.round(startAt - now));
    const duration = Math.max(0, Math.round(endAt - Math.max(now, startAt)));

    const startAnimation = () => {
      // If duration elapsed, just ensure next state and reveal if needed
      const now2 = performance.now();
      const remaining = Math.max(
        0,
        Math.round(endAt - Math.max(now2, startAt))
      );
      const dur = remaining; // may be 0 if late

      const needsReveal = bar.style.opacity !== "1";
      const isFirstRevealWindow = needsReveal && holdRevealRef.current;

      if (isFirstRevealWindow) {
        // Fade in centered with the window and animate width on the first tick as well
        const trans = prefersReduced
          ? "opacity 0ms, width 0ms"
          : `opacity ${dur}ms ${easing}, width ${dur}ms ${easing}`;
        bar.style.transition = trans;
        // Ensure transitions take effect
        void bar.getBoundingClientRect();
        bar.style.opacity = "1";
        bar.style.width = `${pctNext}%`;
        holdRevealRef.current = false;
        fadingRef.current = false;
        return;
      }

      // Normal tick: animate width; include opacity only if hidden for safety
      let trans = `width ${dur}ms ${easing}`;
      if (needsReveal && !prefersReduced) {
        trans = `opacity ${dur}ms ${easing}, ` + trans;
      }
      bar.style.transition = trans;
      if (needsReveal) {
        void bar.getBoundingClientRect();
        bar.style.opacity = "1";
      }
      bar.style.width = `${pctNext}%`;
      fadingRef.current = false;
    };

    if (duration === 0) {
      // Past the window: perform immediate set; if hidden, animate both fade and width together
      if (bar.style.opacity === "0") {
        const fadeMs = prefersReduced ? 0 : 220;
        bar.style.transition = `opacity ${fadeMs}ms ease, width ${fadeMs}ms ease`;
        void bar.getBoundingClientRect();
        bar.style.opacity = "1";
        holdRevealRef.current = false;
      } else {
        bar.style.transition = "opacity 0ms, width 0ms";
      }
      bar.style.width = `${pctNext}%`;
    } else {
      const adjustedDelay = fadingRef.current ? Math.max(delay, 60) : delay;
      if (adjustedDelay === 0) {
        startAnimation();
      } else {
        const id = window.setTimeout(startAnimation, adjustedDelay);
        animTimerRef.current = id as unknown as number;
      }
    }

    // Cleanup on unmount/re-run handled at top by clearing timeout
  }, [
    isConfigured,
    isRunning,
    timeLeft,
    sessionType,
    maxWorkMinutes,
    maxBreakMinutes,
    fibIndex,
    fibSequence,
  ]);

  // Sound logic moved to src/sound.ts

  // Switch between work and break
  const switchSession = useCallback(() => {
    const newSessionType: SessionType =
      sessionType === "work" ? "break" : "work";
    const newFibIndex = sessionType === "work" ? fibIndex : fibIndex + 1;
    // Fade out and reset the progress bar to avoid lingering full bar with new color
    const bar = progressRef.current;
    if (bar) {
      // Stop any running animation and fade out
      bar.style.transition = "opacity 220ms ease";
      bar.style.opacity = "0";
      fadingRef.current = true;
      if (fadeTimerRef.current !== null) {
        clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      const resetAfterFade = window.setTimeout(() => {
        // Fully hidden now: reset width and swap color while invisible
        bar.style.transition = "none";
        // Start from 0% and animate in on the first tick
        bar.style.width = `0%`;
        // Remove min-cap until the next session's first tick
        bar.classList.remove("min-cap");
        setBarSessionType(newSessionType);
        // Keep opacity at 0; we'll fade in together with the first width animation
        bar.style.opacity = "0";
        // Hold reveal so snap logic doesn't show it prematurely
        holdRevealRef.current = true;
        // Allow width animations to schedule; the effect will avoid snapping opacity to 1 at 0%
        fadingRef.current = false;
        fadeTimerRef.current = null;
      }, 230);
      fadeTimerRef.current = resetAfterFade as unknown as number;
    }
    // Clear any scheduled per-tick animation timer
    if (animTimerRef.current !== null) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }

    setSessionType(newSessionType);
    setFibIndex(newFibIndex);

    const sequence = fibSequence;
    const index = Math.min(newFibIndex, sequence.length - 1);
    const fibValue = sequence[index];

    const duration =
      newSessionType === "work"
        ? Math.min(fibValue, maxWorkMinutes)
        : Math.min(fibValue, maxBreakMinutes);

    setTimeLeft(duration * 60);
  }, [sessionType, fibIndex, fibSequence, maxWorkMinutes, maxBreakMinutes]);

  // Timer countdown
  useEffect(() => {
    if (!isRunning || timeLeft <= 0) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // Session ended
          // Play arpeggio based on which session just finished
          playFinishSound(sessionType);
          switchSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, timeLeft, sessionType, switchSession]);

  // Start configuration
  const handleStart = () => {
    const fib = generateFibSequence(maxWorkMinutes, maxBreakMinutes);
    setFibSequence(fib);
    setIsConfigured(true);
    const clampedStart = Math.min(startIndex, fib.length - 1);
    setFibIndex(clampedStart);
    setInitialFibIndex(clampedStart);
    setSessionType("work");
    setBarSessionType("work");
    setTimeLeft(Math.min(fib[clampedStart], maxWorkMinutes) * 60);
    setIsRunning(true);

    // Subtle start chime
    playStartChime();

    // Prepare the progress bar to reveal on the first tick (stay hidden until then)
    const bar = progressRef.current;
    if (bar) {
      bar.style.transition = "none";
      // Start from 0% and animate in on the first tick
      bar.style.width = `0%`;
      bar.style.opacity = "0";
      // Hold reveal to avoid initial immediate fade; animation effect will release it
      holdRevealRef.current = true;
      fadingRef.current = false;
    }
  };

  // Pause/Resume
  const togglePause = () => {
    if (isRunning) {
      // Going to pause
      playPauseChime();
      setIsRunning(false);
      // Clear any pending animation timer to prevent jumps
      if (animTimerRef.current !== null) {
        clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      // Snap progress bar to current state without animation
      const bar = progressRef.current;
      if (bar) {
        const sequence = fibSequence;
        const index = Math.min(fibIndex, sequence.length - 1);
        const fibValue = sequence[index];
        const minutes =
          sessionType === "work"
            ? Math.min(fibValue, maxWorkMinutes)
            : Math.min(fibValue, maxBreakMinutes);
        const totalSeconds = minutes * 60;
        const elapsed = Math.max(
          0,
          Math.min(totalSeconds, totalSeconds - timeLeft)
        );
        const pct = (elapsed / totalSeconds) * 100;
        bar.style.transition = "none";
        bar.style.width = `${pct}%`;
      }
    } else {
      // Resuming
      playStartChime();
      setIsRunning(true);
      // Reset timing reference so progress bar doesn't jump on resume
      lastTickAtRef.current = null;
    }
  };

  // Skip to next session
  const handleSkip = () => {
    if (!isConfigured) return;
    // Play the same arpeggio as if this session just finished
    playFinishSound(sessionType);
    switchSession();
  };

  // Reset
  const handleReset = () => {
    playResetChime();
    setIsRunning(false);
    setIsConfigured(false);
    setFibIndex(0);
    setInitialFibIndex(0);
    setSessionType("work");
    setBarSessionType("work");
    setTimeLeft(0);
    // Force a reverse spin on the sign even if label doesn't change
    setReverseNonce((n) => n + 1);
  };

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  };

  return (
    <div className="app">
      <div className="container">
        <h1>🍅 Pomodacci</h1>

        <div className="main-box">
          {/* Timer Display */}
          <div className="timer-box">
            <div className="timer-header">
              <div className="header-left">
                <span className="session-number">
                  <AnimatedSwap
                    value={
                      isConfigured
                        ? `Session ${Math.max(
                            1,
                            fibIndex - initialFibIndex + 1
                          )}`
                        : "Session --"
                    }
                  />
                </span>
              </div>
              <div className="header-center">
                <div className="session-type">
                  <FlipSign
                    label={
                      !isConfigured
                        ? "Ready to Focus"
                        : sessionType === "work"
                        ? "💼 Work"
                        : "☕ Break"
                    }
                    reverseNonce={reverseNonce}
                  />
                </div>
              </div>
              <div className="header-right">
                <span className="session-length">
                  <AnimatedSwap
                    value={
                      isConfigured ? `${getCurrentDuration()} min` : "-- min"
                    }
                    className="swap-right"
                  />
                </span>
              </div>
            </div>

            <div
              className={`time-display ${!isConfigured ? "placeholder" : ""} ${isConfigured && !isRunning ? "paused" : ""} ${isConfigured ? sessionType : ""}`}
            >
              {isConfigured ? formatTime(timeLeft) : "00:00"}
            </div>

            {/* Progress Bar */}
            <div className="progress-container">
              <div
                className={`progress-bar ${isConfigured ? barSessionType : ""}`}
                ref={progressRef}
              />
              {/* cap removed */}
            </div>
          </div>

          {/* Controls */}
          <div className="controls">
            <button
              className={`control-btn start ${isConfigured && isRunning ? 'pause' : ''}`}
              onClick={isConfigured ? togglePause : handleStart}
              disabled={
                !isConfigured && (maxWorkMinutes <= 0 || maxBreakMinutes <= 0)
              }
            >
              {!isConfigured && (
                <>
                  <Play size={20} fill="currentColor" />
                  <span>Start</span>
                </>
              )}
              {isConfigured && isRunning && (
                <>
                  <Pause size={20} fill="currentColor" />
                  <span>Pause</span>
                </>
              )}
              {isConfigured && !isRunning && (
                <>
                  <Play size={20} fill="currentColor" />
                  <span>Resume</span>
                </>
              )}
            </button>
            <button
              className="control-btn skip"
              onClick={handleSkip}
              disabled={!isConfigured}
            >
              <SkipForward size={20} fill="currentColor" />
              <span>Skip</span>
            </button>
            <button
              className="control-btn reset"
              onClick={handleReset}
              disabled={!isConfigured}
            >
              <RotateCcw size={20} strokeWidth={3} />
              <span>Reset</span>
            </button>
          </div>

          {/* Configuration */}
          <div className="config-section">
            {/* Start-at Slider */}
            <div className={`start-slider ${isDragging ? "dragging" : ""}`}>
              <div className="slider-header">
                <label className="slider-label">Start at session length</label>
                <span className="slider-selected">
                  {fibChoices[effectiveStartIndex]} min
                </span>
              </div>
              <div
                className={`slider-track ${isConfigured ? "disabled" : ""}`}
                ref={sliderTrackRef}
                role="slider"
                aria-valuemin={0}
                aria-valuemax={fibChoices.length - 1}
                aria-valuenow={effectiveStartIndex}
                aria-label="Start at session length"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (isConfigured) return;
                  if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                    e.preventDefault();
                    setStartIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                    e.preventDefault();
                    setStartIndex((i) =>
                      Math.min(fibChoices.length - 1, i + 1)
                    );
                  }
                }}
              >
                {/* Ticks and labels */}
                {sliderPositions.positions.map((pct, i) => (
                  <div
                    key={`tick-${i}-${fibChoices[i]}`}
                    className="slider-tick"
                    style={{ left: `${pct}%` }}
                  >
                    <div className="slider-tick-label">{fibChoices[i]}</div>
                  </div>
                ))}
                {/* Thumb */}
                <div
                  className={`slider-thumb ${isDragging ? "dragging" : ""}`}
                  style={{
                    left: `${
                      sliderPositions.positions[effectiveStartIndex] || 0
                    }%`,
                  }}
                  onPointerDown={startDrag}
                />
              </div>
            </div>

            <div className="input-row">
              <div className="input-group">
                <label>Final Work (min)</label>
                <div className="input-group-inner">
                  <button
                    className="input-spinner-btn"
                    onClick={() =>
                      setMaxWorkMinutes(Math.max(1, maxWorkMinutes - 1))
                    }
                    disabled={isConfigured}
                    aria-label="Decrease work minutes"
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={maxWorkMinutes}
                    onChange={(e) => setMaxWorkMinutes(Number(e.target.value))}
                    disabled={isConfigured}
                  />
                  <button
                    className="input-spinner-btn"
                    onClick={() =>
                      setMaxWorkMinutes(Math.min(120, maxWorkMinutes + 1))
                    }
                    disabled={isConfigured}
                    aria-label="Increase work minutes"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <div className="input-group">
                <label>Final Break (min)</label>
                <div className="input-group-inner">
                  <button
                    className="input-spinner-btn"
                    onClick={() =>
                      setMaxBreakMinutes(Math.max(1, maxBreakMinutes - 1))
                    }
                    disabled={isConfigured}
                    aria-label="Decrease break minutes"
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={maxBreakMinutes}
                    onChange={(e) => setMaxBreakMinutes(Number(e.target.value))}
                    disabled={isConfigured}
                  />
                  <button
                    className="input-spinner-btn"
                    onClick={() =>
                      setMaxBreakMinutes(Math.min(60, maxBreakMinutes + 1))
                    }
                    disabled={isConfigured}
                    aria-label="Increase break minutes"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              {/* Volume: hover-to-expand pill */}
              <div className="volume-ui">
                <div className="volume-fab" role="group" aria-label="Volume">
                  <div className="volume-value">{Math.round(volume)}</div>
                  <div className="volume-slider-wrap">
                    <div className="volume-slider-frame">
                      <input
                        className="volume-slider"
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={volume}
                        style={
                          { "--fill-pct": `${volume}%` } as React.CSSProperties
                        }
                        aria-label="Master volume"
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setVolume(Math.round(val / 5) * 5);
                        }}
                      />
                    </div>
                  </div>
                  <div
                    className="volume-icon-box"
                    onClick={toggleMute}
                    role="button"
                    aria-label={isMuted ? "Unmute" : "Mute"}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleMute();
                      }
                    }}
                  >
                    <div className="volume-icon">
                      {volume === 0 ? (
                        <VolumeX size={18} />
                      ) : volume < 50 ? (
                        <Volume1 size={18} />
                      ) : (
                        <Volume2 size={18} />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="footer-info">
          <p className="tagline">
            🌱 Build focus naturally with the Fibonacci sequence!
          </p>
          <p className="description">
            Start small, grow strong. Your sessions progressively lengthen (1,
            1, 2, 3, 5, 8, 13...) until reaching your max, letting you ease into
            deep work instead of jumping straight to 25-minute sprints.
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
// Inline AnimatedSwap & FlipSign removed; now imported modular components.
