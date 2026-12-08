"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { pendingCount } from "@/lib/sync";
import { requestSync, useSyncState } from "@/lib/syncStatus";
import { Button, Card, CardTitle } from "../ui";

function ago(iso: string) {
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return `${Math.round(s / 3600)} h ago`;
}

export function AccountSection() {
  const sync = useSyncState();
  const pending = useLiveQuery(pendingCount, []) ?? 0;

  if (!sync.configured) {
    return (
      <Card>
        <CardTitle>Backup &amp; sync</CardTitle>
        <p className="text-ink-2">
          Everything is saved on this phone and works offline. Sync isn&apos;t set up yet: add your Supabase keys (see the
          README) to back up and use another device.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <CardTitle>Backup &amp; sync</CardTitle>
      {sync.email ? <SignedIn email={sync.email} pending={pending} /> : <SignIn pending={pending} />}
    </Card>
  );
}

function SignedIn({ email, pending }: { email: string; pending: number }) {
  const sync = useSyncState();
  const status =
    sync.phase === "syncing"
      ? "Syncing…"
      : sync.phase === "offline"
        ? "Offline. Saved on your phone, will sync later."
        : sync.phase === "error"
          ? `Couldn't sync: ${sync.error}`
          : sync.lastSyncedAt
            ? `Synced ${ago(sync.lastSyncedAt)}`
            : "Ready";
  return (
    <div className="space-y-3">
      <p className="text-ink-2">
        Signed in as <span className="font-semibold text-ink">{email}</span>
      </p>
      <p className={`text-sm ${sync.phase === "error" ? "text-rose" : "text-ink-2"}`} aria-live="polite">
        {status}
        {pending > 0 && sync.phase !== "syncing" && ` · ${pending} change${pending === 1 ? "" : "s"} waiting`}
      </p>
      <div className="flex gap-2">
        <Button variant="soft" className="flex-1" onClick={requestSync} disabled={sync.phase === "syncing"}>
          Sync now
        </Button>
        <Button variant="ghost" onClick={() => getSupabase()?.auth.signOut()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}

function SignIn({ pending }: { pending: number }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  };

  const verify = async () => {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setError(error.message);
  };

  return (
    <div className="space-y-3">
      <p className="text-ink-2">
        Everything works offline on this phone. Sign in to back it up{pending > 0 ? ` (${pending} changes ready)` : ""}.
      </p>
      {step === "email" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="space-y-2"
        >
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-14 w-full rounded-2xl border border-line bg-sunken px-4"
          />
          <Button type="submit" className="w-full" disabled={busy || !email.includes("@")}>
            {busy ? "Sending…" : "Email me a 6-digit code"}
          </Button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
          className="space-y-2"
        >
          <p className="text-sm text-ink-2">Code sent to {email}. It can take a minute.</p>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
            className="tabular min-h-14 w-full rounded-2xl border border-line bg-sunken px-4 text-center text-2xl tracking-[0.4em]"
          />
          <Button type="submit" className="w-full" disabled={busy || code.length < 6}>
            {busy ? "Checking…" : "Sign in"}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("email")}>
            Use a different email
          </Button>
        </form>
      )}
      {error && <p className="text-sm text-rose">{error}</p>}
    </div>
  );
}
