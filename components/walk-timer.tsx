"use client";

import { useEffect, useRef, useState } from "react";

const FIVE_MINUTES = 5 * 60;

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function WalkTimer({ pending, onDone }: { pending: boolean; onDone: () => void }) {
  const [left, setLeft] = useState(FIVE_MINUTES);
  const [running, setRunning] = useState(false);
  const fired = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setLeft((seconds) => (seconds <= 1 ? 0 : seconds - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running || left > 0 || fired.current) return;
    fired.current = true;
    setRunning(false);
    onDoneRef.current();
  }, [left, running]);

  function reset() {
    setRunning(false);
    setLeft(FIVE_MINUTES);
    fired.current = false;
  }

  return (
    <div className="timer">
      <p className="clock" aria-live="polite">
        {clock(left)}
      </p>
      <div className="row">
        {running ? (
          <button type="button" className="btn" onClick={() => setRunning(false)}>
            Pause
          </button>
        ) : (
          <button
            type="button"
            className="btn"
            disabled={pending}
            onClick={() => {
              if (left === 0) setLeft(FIVE_MINUTES);
              setRunning(true);
            }}
          >
            {left === FIVE_MINUTES ? "Start the five" : left === 0 ? "Start again" : "Resume"}
          </button>
        )}
        {left !== FIVE_MINUTES ? (
          <button type="button" className="btn-ghost" onClick={reset}>
            Reset
          </button>
        ) : null}
      </div>
    </div>
  );
}
