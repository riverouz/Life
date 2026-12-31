"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { tokenFromLink } from "@/lib/authLink";
import { formatDay, todayIn } from "@/lib/dates";
import { loadSupabase } from "@/lib/supabase";
import { pendingCount } from "@/lib/sync";
import { leaveOnPurpose, requestSync, syncSettled, useSyncState } from "@/lib/syncStatus";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Button, Card, CardTitle, useBackClose } from "../ui";
import { normalizeNum } from "@/lib/num";
import { ENTRIES_SQL } from "@/lib/entriesSql";

function ago(iso: string, tr: (key: "ago.now" | "ago.min" | "ago.h", vars?: { n: number }) => string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return tr("ago.now");
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return tr("ago.now");
  if (s < 3600) return tr("ago.min", { n: Math.round(s / 60) });
  if (s < 24 * 3600) return tr("ago.h", { n: Math.round(s / 3600) });
  try {
    return formatDay(todayIn(undefined, new Date(ms)), { day: "numeric", month: "short" });
  } catch {
    return tr("ago.h", { n: Math.round(s / 3600) });
  }
}

export function AccountSection() {
  const { t } = useI18n();
  const sync = useSyncState();
  const pending = useLiveQuery(pendingCount, []) ?? 0;
  const [open, setOpen] = useState(false);

  if (!sync.configured) {
    return (
      <Card className="st-paper">
        <CardTitle>{t("sync.title")}</CardTitle>
        <p className="text-ink-2">{t("sync.unconfigured")}</p>
      </Card>
    );
  }

  // Signed out it is one row: the form comes when it's asked for.
  if (!sync.email && !open)
    return (
      <Card className="st-paper">
        <button data-paper className="press flex min-h-14 w-full items-center gap-3 text-start" aria-expanded={false} onClick={() => setOpen(true)}>
          <Icon name="copy" className="size-6" />
          <span className="flex-1 text-lg font-bold">{t("sync.title")}</span>
          <Icon name="down" className="size-5" />
        </button>
      </Card>
    );

  return (
    <Card className="st-paper">
      <CardTitle>{t("sync.title")}</CardTitle>
      {sync.email ? <SignedIn email={sync.email} pending={pending} /> : <SignIn pending={pending} />}
    </Card>
  );
}

function SignedIn({ email, pending }: { email: string; pending: number }) {
  const { t } = useI18n();
  const sync = useSyncState();
  const [confirmOut, setConfirmOut] = useState<{ left: number } | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const status =
    sync.phase === "syncing"
      ? t("sync.syncing")
      : sync.phase === "offline"
        ? t("sync.offline")
        : sync.phase === "error"
          ? t("sync.errorSafe")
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
      {/* The technical reason, small and left-to-right, for whoever looks after the server. */}
      {sync.phase === "error" && sync.error && (
        <p className="text-xs break-words text-ink-3" dir="ltr">
          {sync.error}
        </p>
      )}
      {sync.refused > 0 && <p className="text-sm text-rose">{t("sync.refused", { n: sync.refused })}</p>}
      {sync.missing.includes("entries") && <EntriesUpdate />}
      <div className="flex gap-2">
        <Button variant="soft" className="flex-1" onClick={requestSync} disabled={sync.phase === "syncing"}>
          {t("sync.now")}
        </Button>
        <Button variant="ghost" disabled={checkingOut} onClick={() => void prepareLeave()}>
          {t("sync.out")}
        </Button>
      </div>
      {confirmOut !== null && (
        <div role="alert" className="rounded-2xl border border-line bg-sunken p-3 space-y-2.5">
          <p className="text-sm font-semibold text-rose">
            {confirmOut.left > 0 ? t("sync.outPending", { n: confirmOut.left }) : t("sync.outAsk")}
          </p>
          <div className="flex gap-2">
            <Button variant="soft" className="flex-1 text-rose" onClick={() => void doLeave()}>
              {t("sync.out")}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmOut(null)}>
              {t("work.cancel")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  async function prepareLeave() {
    setCheckingOut(true);
    try {
      const waiting = await pendingCount();
      if (waiting > 0 && navigator.onLine) {
        requestSync();
        await syncSettled(8000);
      }
      const left = await pendingCount();
      setConfirmOut({ left });
    } finally {
      setCheckingOut(false);
    }
  }

  async function doLeave() {
    setConfirmOut(null);
    leaveOnPurpose();
    await loadSupabase().then((sb) => sb?.auth.signOut());
  }
}

export function SignIn({ pending }: { pending: number }) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [link, setLink] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useBackClose(step === "code", () => setStep("email"));

  // Supabase answers in English; say it in the app's language. The raw message goes to the console.
  const authError = (message: string) => {
    console.error(message);
    if (/rate limit|too many/i.test(message)) return t("sync.tooMany");
    if (/expired|invalid|otp/i.test(message)) return t("sync.badCode");
    if (/fetch|network|load failed/i.test(message)) return t("sync.noNet");
    return t("sync.failed");
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const sb = await loadSupabase();
      if (!sb) return;
      const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
      if (error) setError(authError(error.message));
      else setStep("code");
    } catch (e) {
      setError(authError(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      const sb = await loadSupabase();
      if (!sb) return;
      const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
      if (error) setError(authError(error.message));
    } catch (e) {
      setError(authError(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  const signInWithLink = async () => {
    const token = tokenFromLink(link);
    if (!token) return setError(t("sync.badLink"));
    setBusy(true);
    setError(null);
    try {
      const sb = await loadSupabase();
      if (!sb) return;
      const { error } = await sb.auth.verifyOtp({ token_hash: token.hash, type: token.type });
      if (error) setError(authError(error.message));
    } catch (e) {
      setError(authError(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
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
            aria-label={t("sync.title")}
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
            aria-label={t("sync.in")}
            value={code}
            onChange={(e) => setCode(normalizeNum(e.target.value).replace(/\D/g, ""))}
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
              aria-label={t("sync.linkIn")}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && link === "") {
                  e.stopPropagation();
                  setShowLink(false);
                }
              }}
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

/** Shown while the server lacks the entries table: what that means, and the update ready to paste. */
function EntriesUpdate() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2 rounded-2xl bg-sunken p-3">
      <p className="text-[0.9375rem] font-bold">{t("sync.partTitle")}</p>
      <p className="text-sm text-ink-2">{t("sync.partBody")}</p>
      <ol className="list-decimal space-y-1 ps-5 text-sm text-ink-2">
        <li>{t("sync.step1")}</li>
        <li>{t("sync.step2")}</li>
        <li>{t("sync.step3")}</li>
      </ol>
      <Button
        variant="soft"
        className="w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(ENTRIES_SQL);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? t("sync.copied") : t("sync.copySql")}
      </Button>
    </div>
  );
}
