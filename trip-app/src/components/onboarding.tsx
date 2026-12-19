"use client";

import { Input } from "@/components/ui/input";
import { useState, type FormEvent } from "react";
import { join, resetMember, reserve, changeAvatar } from "@/app/actions";
import type { Dictionary } from "@/lib/i18n";
import { icons, colors, MemberAvatar } from "./member-avatar";

export function Invite({ path, t }: { path: string; t: Dictionary }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="my-5 grid gap-2 rounded-xl bg-teal-50 p-4">
      <p>{t.admin}</p>
      <button
        className="primary"
        onClick={async () => {
          const url = location.origin + path;
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            window.prompt(t.invite, url);
          }
        }}
      >
        {copied ? t.copied : t.invite}
      </button>
    </div>
  );
}

export function Onboarding({
  access,
  tripId,
  available,
  legacy,
  taken,
  t,
}: {
  access: string;
  tripId: string;
  legacy: boolean;
  available: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
    access_state: string;
  }[];
  taken: string[];
  t: Dictionary;
}) {
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const storageKey = "member_" + tripId;
  const current = available.find((m) => m.id === id)?.avatar_icon;
  const used = new Set([...taken, ...available.map((m) => m.avatar_icon)]);
  const choices = icons.filter((icon) => icon === current || !used.has(icon));
  async function connect(form: FormData) {
    setPending(true);
    setError("");
    try {
      const failure = await join(access, form);
      if (failure) return setError(t[failure]);
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      location.replace(location.href);
    } catch {
      setError(t.saveFailed);
    } finally {
      setPending(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.set("mode", "join");
    void connect(form);
  }
  return (
    <form method="post" onSubmit={submit}>
      <fieldset className="grid min-w-0 gap-5" disabled={pending}>
        {legacy && (
          <button
            className="rounded-xl bg-teal-50 p-3 font-semibold text-teal-900"
            type="button"
            onClick={() => {
              const form = new FormData();
              form.set("mode", "legacy");
              try {
                const token = localStorage.getItem(storageKey);
                if (token) form.set("legacy", token);
              } catch {}
              void connect(form);
            }}
          >
            {t.importLegacy}
          </button>
        )}{" "}
        <label>
          {t.who}
          <select name="id" value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">{t.new}</option>
            {available.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.avatar_icon}
              </option>
            ))}
          </select>
        </label>
        {!id && (
          <label>
            {t.name}
            <Input required pattern=".*\S.*" maxLength={40} name="name" />
          </label>
        )}
        {available.find((m) => m.id === id)?.access_state === "protected" && (
          <label>
            {t.reclaimCode}
            <Input required name="code" maxLength={40} autoComplete="off" />
          </label>
        )}
        <AnimalPicker t={t} choices={choices} current={current} />{" "}
        <fieldset key={id}>
          <legend>{t.color}</legend>
          {colors.map((color, i) => (
            <label key={color} className="choice">
              <input
                type="radio"
                aria-label={t.color + " " + (i + 1)}
                name="avatar_color"
                value={color}
                defaultChecked={
                  color ===
                  (available.find((m) => m.id === id)?.avatar_color ??
                    colors[0])
                }
              />
              <MemberAvatar icon="" color={color} />
            </label>
          ))}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={!choices.length}>
          {pending ? t.busy : t.join}
        </button>
      </fieldset>
    </form>
  );
}

function AnimalPicker({
  choices,
  current = "",
  t,
}: {
  choices: string[];
  current?: string;
  t: Dictionary;
}) {
  return (
    <fieldset className="animal-grid" key={current + choices.join("")}>
      <legend>
        {t.icon} · {choices.length}
      </legend>
      {!choices.length && <p role="alert">{t.iconsFull}</p>}
      {choices.map((icon) => (
        <label key={icon} className="choice">
          <input
            type="radio"
            name="avatar_icon"
            value={icon}
            required
            defaultChecked={icon === (current || choices[0])}
          />
          <MemberAvatar icon={icon} color="#F2F5F4" />
        </label>
      ))}
    </fieldset>
  );
}
export function Travelers({
  access,
  path,
  memberId,
  members,
  t,
}: {
  access: string;
  path?: string;
  memberId: string;
  t: Dictionary;
  members: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
  }[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const current = members.find((m) => m.id === memberId)?.avatar_icon;
  const free = icons.filter(
    (icon) => !members.some((m) => m.avatar_icon === icon),
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError("");
    try {
      const action = form.elements.namedItem("name") ? reserve : changeAvatar;
      const failure = await action(access, new FormData(form));
      if (failure) return setError(t[failure]);
      form.reset();
      const panel = form.closest("details");
      if (panel) panel.open = false;
    } catch {
      setError(t.saveFailed);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="mt-4">
      <button
        type="button"
        className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-bold md:hidden"
        aria-expanded={open}
        aria-controls="travelers"
        onClick={() => setOpen(!open)}
      >
        {path ? t.group : t.people} · {members.length}
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      <div id="travelers" className={open ? "" : "max-md:hidden"}>
        {path && <Invite path={path} t={t} />}
        <h2 className="mt-5 hidden md:block">
          {t.people} · {members.length}
        </h2>
        <ul className="my-3 flex flex-wrap gap-3">
          {members.map((m) => (
            <li className="flex min-w-0 items-center gap-2" key={m.id}>
              <MemberAvatar icon={m.avatar_icon} color={m.avatar_color} />
              {m.name}
              {m.id === memberId && " ✓"}
            </li>
          ))}
        </ul>
        {path && members.length > 1 && (
          <ResetAccess
            t={t}
            access={access}
            members={members.filter((m) => m.id !== memberId)}
          />
        )}
        {current && (
          <details className="my-4 rounded-xl bg-white p-3">
            <summary className="text-sm font-semibold">
              {t.changeAnimal}
            </summary>
            <form method="post" onSubmit={submit} className="mt-3 grid gap-2">
              <AnimalPicker
                t={t}
                choices={[current, ...free]}
                current={current}
              />
              <button className="primary" disabled={pending}>
                {pending ? t.busy : t.save}
              </button>
            </form>
          </details>
        )}
        {error && <p role="alert">{error}</p>}
        {path && !free.length && <p>{t.iconsFull}</p>}
        {path && free.length > 0 && (
          <form method="post" onSubmit={submit} className="grid gap-2">
            <Input
              required
              pattern=".*\S.*"
              name="name"
              maxLength={40}
              aria-label={t.name}
              placeholder={t.name}
              disabled={pending}
            />
            <label>
              {t.icon}
              <select
                key={free.join("")}
                name="avatar_icon"
                disabled={pending}
                className="text-xl"
              >
                {free.map((icon) => (
                  <option key={icon} value={icon}>
                    {icon}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary" disabled={pending}>
              {pending ? t.busy : t.add}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
type Person = { id: string; name: string; avatar_icon: string };
export function OwnerRecovery({
  access,
  candidates,
  t,
}: {
  access: string;
  candidates: Person[];
  t: Dictionary;
}) {
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <details className="my-3 rounded-xl bg-amber-50 p-3">
      <summary className="font-bold">{t.ownerRecovery}</summary>
      <p className="my-3">{t.ownerWarning}</p>
      <form
        method="post"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!confirm(t.ownerWarning)) return;
          const form = new FormData(e.currentTarget);
          form.set("mode", "owner");
          setBusy(true);
          try {
            if (await join(access, form)) setFailed(true);
            else location.reload();
          } catch {
            setFailed(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <select required name="id" aria-label={t.who}>
          {candidates.map((m) => (
            <option key={m.id} value={m.id}>
              {m.avatar_icon} {m.name}
            </option>
          ))}
        </select>
        <button disabled={busy} className="primary mt-3">
          {t.ownerRecovery}
        </button>
        {failed && <p role="alert">{t.accessError}</p>}
      </form>
    </details>
  );
}

function ResetAccess({
  access,
  members,
  t,
}: {
  access: string;
  members: Person[];
  t: Dictionary;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <details className="my-4 rounded-xl bg-white p-3">
      <summary className="font-bold text-red-800">{t.reset}</summary>
      <p className="mt-2">{t.resetInfo}</p>
      <form
        method="post"
        onChange={() => setMessage("")}
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const id = String(data.get("id")),
            secure = data.has("protect");
          const name = members.find((m) => m.id === id)?.name;
          if (!confirm(name + " — " + (secure ? t.resetInfo : t.quickWarning)))
            return;
          setBusy(true);
          setMessage("");
          try {
            const result = await resetMember(access, id, secure);
            setMessage(
              !result.ok
                ? t.accessError
                : result.code
                  ? t.reclaimHint + " " + result.code.match(/.{4}/g)?.join("-")
                  : t.resetDone,
            );
          } catch {
            setMessage(t.accessError);
          } finally {
            setBusy(false);
          }
        }}
      >
        <select name="id" aria-label={t.people}>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.avatar_icon} {m.name}
            </option>
          ))}
        </select>
        <label className="my-3 flex gap-2">
          <input type="checkbox" name="protect" defaultChecked />
          {t.protect}
        </label>
        <button disabled={busy} className="font-semibold text-red-800">
          {t.reset}
        </button>
        {message && (
          <p role="status" className="mt-3 break-words">
            {message}
          </p>
        )}
      </form>
    </details>
  );
}
