"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RULE } from "../lib/copy";
import { countdownText, mediumDate, streakText } from "../lib/rules";
import type { LifeState } from "../lib/types";
import { BodyView } from "./body-view";
import { MoreView } from "./more-view";
import { TodayView } from "./today-view";
import { WeekView } from "./week-view";

type Tab = "today" | "week" | "body" | "more";

function localDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function isState(value: unknown): value is LifeState {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.day === "string" && Array.isArray(record.habits) && typeof record.profile === "object";
}

export function LifeApp() {
  const [state, setState] = useState<LifeState | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [hour, setHour] = useState(12);
  const [error, setError] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [pending, setPending] = useState(false);
  const requestId = useRef(0);
  const stateRef = useRef<LifeState | null>(null);
  stateRef.current = state;

  const load = useCallback(async (week?: string | null) => {
    const id = ++requestId.current;
    const day = localDay();
    const params = new URLSearchParams({ day });
    if (week) params.set("week", week);
    try {
      const response = await fetch(`/api/state?${params.toString()}`, { cache: "no-store" });
      if (id !== requestId.current) return;
      if (response.status === 401) {
        setSignedOut(true);
        setBooting(false);
        return;
      }
      const payload: unknown = await response.json();
      if (!response.ok || !isState(payload)) {
        const message =
          payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "Couldn't open the book.";
        throw new Error(message);
      }
      setState(payload);
      setError(null);
      setSignedOut(false);
    } catch (cause) {
      if (id !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : "Couldn't open the book.");
    } finally {
      if (id === requestId.current) {
        setBooting(false);
        setPending(false);
      }
    }
  }, []);

  useEffect(() => {
    setHour(new Date().getHours());
    const hash = window.location.hash.replace("#", "");
    if (hash === "week" || hash === "body" || hash === "more") setTab(hash);
    void load();
  }, [load]);

  function selectTab(next: Tab) {
    setTab(next);
    const url = next === "today" ? window.location.pathname : `#${next}`;
    window.history.replaceState(null, "", url);
  }

  async function send(action: string, extra: Record<string, unknown>) {
    const current = stateRef.current;
    if (!current) return;
    const id = ++requestId.current;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/state", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ action, day: current.day, week: current.weekStart, ...extra }),
      });
      const payload: unknown = await response.json();
      if (id !== requestId.current) return;
      if (!response.ok || !isState(payload)) {
        const message =
          payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "Couldn't save that. Try again.";
        throw new Error(message);
      }
      setState(payload);
    } catch (cause) {
      if (id !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : "Couldn't save that. Try again.");
    } finally {
      if (id === requestId.current) setPending(false);
    }
  }

  if (booting && !state) {
    return (
      <main className="frame">
        <div className="stage">
          <p className="kicker">Life</p>
          <h1>Opening the book…</h1>
        </div>
      </main>
    );
  }

  if (signedOut || !state) {
    return (
      <main className="frame">
        <div className="stage">
          <p className="kicker">Life</p>
          <h1>{signedOut ? "This book opens when you're signed in." : "Couldn't open the book."}</h1>
          {error ? (
            <p className="toast" role="status">
              {error}
            </p>
          ) : null}
          <div className="stack">
            <button type="button" className="btn" onClick={() => void load()}>
              Try again
            </button>
          </div>
        </div>
      </main>
    );
  }

  const days = state.countdown?.days;

  return (
    <main className="frame">
      <aside className="rail">
        <p className="wordmark">Life</p>
        {state.countdown ? (
          <p className="rail-count">
            {days != null && days >= 0 ? days : "0"}
            <span>
              {days != null && days >= 0 ? mediumDate(state.countdown.weddingOn) : countdownText(days ?? 0)}
            </span>
          </p>
        ) : (
          <p className="rail-count">
            —
            <span>No date set yet.</span>
          </p>
        )}
        <p className="rail-streak">{streakText(state.streak, state.todayDone)}</p>
        <p className="rail-rule">{RULE}</p>
      </aside>
      <div className="stage">
        {error ? (
          <p className="toast" role="status">
            {error}
          </p>
        ) : null}
        <div hidden={tab !== "today"}>
          <TodayView
            state={state}
            hour={hour}
            pending={pending}
            onToggle={(slug, done) => void send("checkin", { slug, done, habitDay: state.day })}
            onWalkDone={() => void send("checkin", { slug: "walk", done: true, habitDay: state.day })}
            onFuel={(patch) => void send("fuel", patch)}
            onSleep={(patch) => void send("sleep", patch)}
            onJournal={(body) => void send("journal", { body })}
            onOpenWeek={() => selectTab("week")}
            onOpenMore={() => selectTab("more")}
          />
        </div>
        <div hidden={tab !== "week"}>
          <WeekView
            state={state}
            pending={pending}
            onToggle={(slug, habitDay, done) => void send("checkin", { slug, habitDay, done })}
            onWeek={(week) => {
              setPending(true);
              void load(week);
            }}
          />
        </div>
        <div hidden={tab !== "body"}>
          <BodyView state={state} pending={pending} onWeight={(kg, weighDay) => void send("weight", { kg, weighDay })} />
        </div>
        <div hidden={tab !== "more"}>
          <MoreView
            state={state}
            pending={pending}
            onPhases={(patch) => void send("phases", patch)}
            onProfile={(draft) => void send("profile", { ...draft })}
            onMachine={(name, note) => void send("machine", { name, note })}
            onRemoveMachine={(removeId) => void send("machine", { removeId })}
            onWorkout={(label, minutes, note) => void send("workout", { label, minutes, note })}
            onRemoveWorkout={(removeId) => void send("workout", { removeId })}
          />
        </div>
        <nav className="nav" aria-label="Sections">
          {(
            [
              ["today", "Today"],
              ["week", "Week"],
              ["body", "Body"],
              ["more", "More"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => selectTab(id)}>
              {label}
            </button>
          ))}
        </nav>
      </div>
    </main>
  );
}
