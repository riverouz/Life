"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { tokenFromLink } from "@/lib/authLink";
import { getSupabase } from "@/lib/supabase";
import { pendingCount } from "@/lib/sync";
import { requestSync, useSyncState } from "@/lib/syncStatus";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

function ago(iso: string, tr: (key: "ago.now" | "ago.min" | "ago.h", vars?: { n: number }) => string) {
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return tr("ago.now");
  if (s < 3600) return tr("ago.min", { n: Math.round(s / 60) });
  return tr("ago.h", { n: Math.round(s / 3600) });
}

/** One quiet line for the book. It only reads the sync state. */
export function SyncLine() {
  const { t } = useI18n();
  const sync = useSyncState();
  const pending = useLiveQuery(pendingCount, []) ?? 0;
  let line = t("sync.phoneOnly");
  let warn = false;
  if (sync.configured && sync.email) {
    if (sync.phase === "syncing") line = t("sync.saving");
    else if (sync.phase === "error") {
      line = t("sync.error", { error: sync.error ?? "" });
      warn = true;
    } else if (sync.phase === "offline" && pending > 0) line = t("sync.waitingLine", { n: pending });
    else if (sync.phase === "offline") line = t("sync.phoneOnly");
    else if (sync.lastSyncedAt) line = t("sync.savedWhen", { when: ago(sync.lastSyncedAt, t) });
    else line = t("sync.ready");
  }
  return (
    <p className={`px-1 text-sm ${warn ? "text-rose" : "text-ink-3"}`} aria-live="polite">
      {line}
    </p>
  );
}

export function AccountSection() {
  const { t } = useI18n();
  const sync = useSyncState();
  const pending = useLiveQuery(pendingCount, []) ?? 0;

  if (!sync.configured) {
    return (
      <Card>
        <CardTitle>{t("sync.title")}</CardTitle>
        <p className="text-ink-2">{t("sync.unconfigured")}</p>
      </Card>
    );
  }

  return (
    <Card>
      <CardTitle>{t("sync.title")}</CardTitle>
      {sync.email ? <SignedIn email={sync.email} pending={pending} /> : <SignIn pending={pending} />}
    </Card>
  );
}

function SignedIn({ email, pending }: { email: string; pending: number }) {
  const { t } = useI18n();
  const sync = useSyncState();
  const status =
    sync.phase === "syncing"
      ? t("sync.syncing")
      : sync.phase === "offline"
        ? t("sync.offline")
        : sync.phase === "error"
          ? t("sync.error", { error: sync.error ?? "" })
          : sync.lastSyncedAt
            ? t("sync.synced", { when: ago(sync.lastSyncedAt, t) })
            : t("sync.ready");
  return (
    <div className="space-y-3">
      <p className="text-ink-2">
        {t("sync.as")} <span className="font-semibold text-ink" dir="ltr">{email}</span>
      </p>
      <p className={`text-sm ${sync.phase === "error" ? "text-rose" : "text-ink-2"}`} aria-live="polite">
        {status}
        {pending > 0 && sync.phase !== "syncing" && t(pending === 1 ? "sync.waiting" : "sync.waitings", { n: pending })}
      </p>
      <div className="flex gap-2">
        <Button variant="soft" className="flex-1" onClick={requestSync} disabled={sync.phase === "syncing"}>
          {t("sync.now")}
        </Button>
        <Button variant="ghost" onClick={() => getSupabase()?.auth.signOut()}>
          {t("sync.out")}
        </Button>
      </div>
    </div>
  );
}

function SignIn({ pending }: { pending: number }) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [link, setLink] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setError(null);
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) setError(/rate limit/i.test(error.message) ? t("sync.tooMany") : error.message);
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

  const signInWithLink = async () => {
    const sb = getSupabase();
    if (!sb) return;
    const token = tokenFromLink(link);
    if (!token) return setError(t("sync.badLink"));
    setBusy(true);
    setError(null);
    const { error } = await sb.auth.verifyOtp({ token_hash: token.hash, type: token.type });
    setBusy(false);
    if (error) setError(error.message);
  };

  return (
    <div className="space-y-3">
      <p className="text-ink-2">
        {t("sync.offlineBlurb", { extra: pending > 0 ? t("sync.pending", { n: pending }) : "" })}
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
            {busy ? t("sync.sending") : t("sync.send")}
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
          <p className="text-sm text-ink-2">{t("sync.sent", { email })}</p>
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
            {busy ? t("sync.checking") : t("sync.in")}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("email")}>
            {t("sync.otherEmail")}
          </Button>
        </form>
      )}
      {showLink ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void signInWithLink();
            }}
            className="space-y-2 border-t border-line pt-3"
          >
            <p className="text-sm text-ink-2">{t("sync.linkHow")}</p>
            <input
              type="text"
              inputMode="url"
              dir="ltr"
              autoComplete="off"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://…supabase.co/auth/v1/verify?token=…"
              className="min-h-14 w-full rounded-2xl border border-line bg-sunken px-4 text-sm"
            />
            <Button type="submit" className="w-full" disabled={busy || !link.trim()}>
              {busy ? t("sync.checking") : t("sync.linkIn")}
            </Button>
          </form>
        ) : (
          <Button type="button" variant="ghost" className="w-full" onClick={() => setShowLink(true)}>
            {t("sync.gotLink")}
          </Button>
        )}
      {error && <p className="text-sm text-rose">{error}</p>}
    </div>
  );
}
