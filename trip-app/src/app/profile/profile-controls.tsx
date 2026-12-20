"use client";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormSheet } from "@/components/ui/form-sheet";
import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import {
  startPair,
  finishPair,
  approvePair,
  issueKey,
  recover,
  disconnect,
} from "./actions";

export function ProfileBack({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      className="secondary"
      aria-label={label}
      title={label}
      onClick={() =>
        window.history.length > 1 ? router.back() : router.replace("/")
      }
    >
      <ArrowLeft size={20} />
    </button>
  );
}

export function ProfileControls({
  current,
  devices,
  t,
}: {
  current?: string;
  devices: { id: string; label: string; created_at: string }[];
  t: Dictionary;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [pair, setPair] = useState("");
  const [backup, setBackup] = useState("");
  async function run(action: () => Promise<boolean>, success = "") {
    setMessage("");
    setPending(true);
    try {
      setMessage((await action()) ? success : t.accessError);
    } catch {
      setMessage(t.accessError);
    } finally {
      setPending(false);
    }
  }
  const display = (value: string) => (
    <code className="block select-all break-all rounded-lg bg-accent p-4 text-lg font-bold">
      {value.match(/.{1,4}/g)?.join("-")}
    </code>
  );
  return (
    <fieldset
      disabled={pending}
      className="card grid min-w-0 gap-5 disabled:opacity-70"
    >
      {current ? (
        <>
          <h2>{t.devices}</h2>
          {devices.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"
            >
              <div>
                <strong>{d.label}</strong> {current === d.id && t.thisDevice}
                <p>{d.created_at.slice(0, 10).replaceAll("-", ".")}</p>
              </div>
              <button
                className="text-sm text-red-700"
                onClick={() => {
                  if (confirm(t.disconnectConfirm))
                    void run(async () => {
                      const ok = await disconnect(d.id);
                      if (ok && current === d.id) location.replace("/profile");
                      return ok;
                    });
                }}
              >
                {t.disconnect}
              </button>
            </div>
          ))}
          <FormSheet
            title={t.approve}
            closeLabel={t.close}
            pending={pending}
            mode="action"
            onOpen={() => setMessage("")}
          >
            <p className="mt-3">{t.pairWarn}</p>
            <form
              method="post"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const code = String(new FormData(form).get("code"));
                if (confirm(t.pairWarn))
                  void run(async () => {
                    const ok = await approvePair(code);
                    if (ok) {
                      form.reset();
                      form.closest("dialog")?.close();
                    }
                    return ok;
                  }, t.approved);
              }}
            >
              <input
                name="code"
                required
                maxLength={32}
                aria-label={t.pairCode}
                placeholder={t.pairCode}
                autoComplete="off"
              />
              <button className="primary mt-3">{t.approve}</button>
            </form>
            {message && <p role="status">{message}</p>}
          </FormSheet>
          <p>{t.keyHint}</p>
          <button
            className="primary"
            onClick={() => {
              if (confirm(t.keyHint))
                void run(async () => {
                  const value = await issueKey();
                  if (value) setBackup(value);
                  return !!value;
                });
            }}
          >
            {t.issue}
          </button>
        </>
      ) : (
        <>
          <h2>{t.connect}</h2>
          <p>{t.pairHelp}</p>
          <button
            className="primary"
            onClick={() =>
              void run(async () => {
                const value = await startPair();
                setPair(value ?? "");
                return !!value;
              })
            }
          >
            {t.pairCode}
          </button>
          {pair && (
            <>
              {display(pair)}
              <button
                className="primary"
                onClick={() =>
                  void run(async () => {
                    const ok = await finishPair();
                    if (ok) location.replace("/profile");
                    return ok;
                  })
                }
              >
                {t.finish}
              </button>
            </>
          )}
          <FormSheet
            title={t.recover}
            closeLabel={t.close}
            pending={pending}
            mode="action"
            onOpen={() => setMessage("")}
          >
            <p className="mt-3">{t.recoverHint}</p>
            <form
              method="post"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const value = String(new FormData(form).get("key"));
                if (confirm(t.recoverHint))
                  void run(async () => {
                    const next = await recover(value);
                    if (next) {
                      setBackup(next);
                      form.reset();
                      form.closest("dialog")?.close();
                    }
                    return !!next;
                  });
              }}
            >
              <input
                type="password"
                name="key"
                placeholder={t.recoveryKey}
                aria-label={t.recoveryKey}
                required
                maxLength={80}
                autoComplete="off"
              />
              <button className="primary mt-3">{t.recover}</button>
            </form>
            {message && <p role="status">{message}</p>}
          </FormSheet>
        </>
      )}
      {backup && current && (
        <div role="status">
          <p>{t.keepKey}</p>
          {display(backup)}
          <button onClick={() => setBackup("")}>{t.hideKey}</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
