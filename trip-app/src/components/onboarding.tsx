"use client";

import { Link2, Trash2 } from "lucide-react";
import { FormSheet } from "./ui/form-sheet";
import { Input } from "@/components/ui/input";
import { useActionState, useState, type FormEvent } from "react";
import {
  deleteTrip,
  join,
  resetMember,
  reserve,
  changeAvatar,
} from "@/app/actions";
import type { Dictionary } from "@/lib/i18n";
import { icons, colors, MemberAvatar } from "./member-avatar";

function Invite({ path, t }: { path: string; t: Dictionary }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-1 text-center">
      <p className="text-xs">{t.shareHint}</p>
      <button
        className="secondary min-h-10 border border-input bg-transparent text-foreground"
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
        <Link2 size={16} />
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
    <FormSheet
      title={t.join}
      closeLabel={t.close}
      pending={pending}
      mode="action"
    >
      <form method="post" onSubmit={submit}>
        <fieldset className="grid min-w-0 gap-5" disabled={pending}>
          {legacy && (
            <button
              className="rounded-xl bg-accent p-3 font-semibold text-accent-foreground"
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
            <select
              name="id"
              value={id}
              onChange={(e) => setId(e.target.value)}
            >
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
          <AvatarFields
            t={t}
            choices={choices}
            current={current}
            colorValue={available.find((m) => m.id === id)?.avatar_color}
            key={id}
          />
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={!choices.length}>
            {pending ? t.busy : t.join}
          </button>
        </fieldset>
      </form>
    </FormSheet>
  );
}

export function AvatarFields({
  t,
  choices = [...icons],
  current,
  colorValue,
}: {
  t: Dictionary;
  choices?: string[];
  current?: string;
  colorValue?: string;
}) {
  const [background, setBackground] = useState(colorValue ?? colors[0]);
  return (
    <>
      {" "}
      <AnimalPicker
        t={t}
        choices={choices}
        current={current}
        background={background}
      />{" "}
      <fieldset key={colorValue}>
        <legend>{t.color}</legend>
        {colors.map((color, i) => (
          <label key={color} className="choice">
            <input
              type="radio"
              aria-label={t.color + " " + (i + 1)}
              name="avatar_color"
              value={color}
              onChange={() => setBackground(color)}
              defaultChecked={color === (colorValue ?? colors[0])}
            />
            <MemberAvatar icon="" color={color} />
          </label>
        ))}
      </fieldset>
    </>
  );
}

function AnimalPicker({
  choices,
  background = colors[0],
  current = "",
  t,
}: {
  background?: string;
  choices: string[];
  current?: string;
  t: Dictionary;
}) {
  const visible = choices.slice(0, 15);
  if (current && !visible.includes(current)) visible[14] = current;
  return (
    <fieldset className="animal-grid" key={current + choices.join("")}>
      <legend>
        {t.icon} · {visible.length}
      </legend>
      {!choices.length && <p role="alert">{t.iconsFull}</p>}
      {visible.map((icon) => (
        <label key={icon} className="choice">
          <input
            type="radio"
            name="avatar_icon"
            value={icon}
            required
            defaultChecked={icon === (current || choices[0])}
          />
          <MemberAvatar icon={icon} color={background} />
        </label>
      ))}
    </fieldset>
  );
}
export function Travelers({
  title,
  access,
  path,
  owner,
  memberId,
  members,
  t,
}: {
  access: string;
  title: string;
  path: string;
  owner: boolean;
  memberId: string;
  t: Dictionary;
  members: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
    is_owner: boolean;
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
      form.closest("dialog")?.close();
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
        {t.group} · {members.length}
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      <div
        id="travelers"
        className={open ? "grid gap-3" : "hidden gap-3 md:grid"}
      >
        <h2 className="mt-2 hidden text-base md:block">
          {t.people} · {members.length}
        </h2>
        <ul className="flex flex-wrap gap-3">
          {members.map((m) => (
            <li className="flex min-w-0 items-center gap-2" key={m.id}>
              <MemberAvatar icon={m.avatar_icon} color={m.avatar_color} />
              {m.name}
              {m.is_owner && (
                <small className="font-bold text-accent-foreground">
                  {t.ownerLabel}
                </small>
              )}
              {m.id === memberId && " ✓"}
            </li>
          ))}
        </ul>
        {owner && members.length > 1 && (
          <ResetAccess
            t={t}
            access={access}
            members={members.filter((m) => m.id !== memberId)}
          />
        )}
        {current && (
          <FormSheet
            mode="edit"
            title={t.changeAnimal}
            pending={pending}
            closeLabel={t.close}
            onOpen={() => setError("")}
          >
            <form method="post" onSubmit={submit} className="grid gap-4">
              <AnimalPicker
                t={t}
                choices={[current, ...free]}
                current={current}
              />
              <button className="primary" disabled={pending}>
                {pending ? t.busy : t.save}
              </button>
            </form>
            {error && <p role="alert">{error}</p>}
          </FormSheet>
        )}
        {owner && !free.length && <p>{t.iconsFull}</p>}
        {owner && free.length > 0 && (
          <FormSheet
            title={t.add}
            pending={pending}
            closeLabel={t.close}
            onOpen={() => setError("")}
          >
            <form method="post" onSubmit={submit} className="grid gap-4">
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
                  {free.slice(0, 15).map((icon) => (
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
            {error && <p role="alert">{error}</p>}
          </FormSheet>
        )}
        <Invite path={path} t={t} />
        {owner && <DeleteTrip access={access} title={title} t={t} />}
      </div>
    </div>
  );
}

function DeleteTrip({
  access,
  title,
  t,
}: {
  access: string;
  title: string;
  t: Dictionary;
}) {
  const [value, setValue] = useState("");
  const [failed, action, pending] = useActionState(
    async (_: boolean, form: FormData) => {
      await deleteTrip(access, form);
      return true;
    },
    false,
  );
  return (
    <details
      className="mt-1"
      onToggle={(event) => {
        if (!event.currentTarget.open) setValue("");
      }}
    >
      <summary className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-bold text-primary-foreground">
        <Trash2 size={16} />
        {t.deleteTrip}
      </summary>
      <form
        action={action}
        className="mt-3 grid gap-3 rounded-xl bg-red-50 p-4"
      >
        <p className="text-sm text-red-950">{t.deleteTripWarning}</p>
        <label>
          {t.confirmTripTitle}
          <strong className="mt-1 block whitespace-pre-wrap">{title}</strong>
          <Input
            name="confirmation"
            autoComplete="off"
            required
            value={value}
            onChange={(event) => setValue(event.target.value)}
            disabled={pending}
          />
        </label>
        {failed && <p role="alert">{t.deleteTripFailed}</p>}
        <button
          className="rounded-xl bg-red-700 px-3 py-3 font-bold text-white disabled:opacity-40"
          disabled={pending || value !== title}
        >
          {pending ? t.busy : t.deleteTripForever}
        </button>
      </form>
    </details>
  );
}
type Person = { id: string; name: string; avatar_icon: string };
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
