"use client";
import { FormSheet } from "./ui/form-sheet";
import { TranslatableText } from "./translatable-text";

import { useRef, useState, type FormEvent } from "react";
import { Check, CalendarDays } from "lucide-react";
import { changeChecklist } from "@/app/checklist";
import { isChecked, type ChecklistItem } from "@/lib/domain/checklist";
import type { Dictionary } from "@/lib/i18n";
import { MemberAvatar } from "./member-avatar";
import { Input } from "./ui/input";

function DueDate({ initial, t }: { initial: string; t: Dictionary }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <label>
        {t.due}
        <Input ref={input} type="date" name="due_date" defaultValue={initial} />
      </label>
      <button
        type="button"
        className="mt-1 py-1 text-sm text-accent-foreground underline disabled:no-underline"
        onClick={() => {
          if (input.current) input.current.value = "";
        }}
      >
        {t.noDue}
      </button>
    </div>
  );
}

export function ChecklistRow({
  access,
  t,
  members,
  kind,
  item,
  template,
}: {
  access: string;
  t: Dictionary;
  members: {
    id: string;
    name: string;
    avatar_icon: string;
    avatar_color: string;
  }[];
  kind: ChecklistItem["kind"];
  item?: ChecklistItem;
  template?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<"inline" | "sheet" | null>(null);
  const packing = kind === "PACKING";
  const title =
    item?.title ?? (item?.template_key ? t.essentials[item.template_key] : "");
  const checked = item && isChecked(item);
  const assigned = members.find((m) => m.id === item?.assignee_id);
  const creator = members.find((m) => m.id === item?.created_by);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(
      form,
      (event.nativeEvent as SubmitEvent).submitter,
    );
    if (
      data.get("action") === "delete" &&
      !confirm(packing ? t.confirm : t.deleteItem)
    )
      return;
    data.set("kind", kind);
    if (item) data.set("id", item.id);
    setPending(true);
    setFailed(null);
    const sheet = form.closest("dialog");
    const errorTarget = sheet ? "sheet" : "inline";
    try {
      if (!(await changeChecklist(access, data))) return setFailed(errorTarget);
      if (!item) form.reset();
      sheet?.close();
    } catch {
      setFailed(errorTarget);
    } finally {
      setPending(false);
    }
  }
  return (
    <fieldset
      disabled={pending}
      className="min-w-0 text-sm disabled:opacity-60"
    >
      {item && (
        <>
          <form method="post" onSubmit={submit}>
            <input
              type="hidden"
              name="checked"
              value={checked ? "no" : "yes"}
            />
            <button
              name="action"
              value="check"
              role="checkbox"
              aria-checked={checked}
              className="flex w-full items-center gap-3 py-1 text-left font-bold"
            >
              <span
                className={
                  checked
                    ? "grid size-6 shrink-0 place-items-center rounded-lg bg-accent-foreground text-white"
                    : "size-6 shrink-0 rounded-lg border-2 border-border"
                }
              >
                {checked && <Check size={18} />}
              </span>
              <span
                className={checked ? "text-muted-foreground line-through" : ""}
              >
                {title}
              </span>
            </button>
            {item.title && (
              <TranslatableText
                access={access}
                t={t}
                id={item.id}
                text={title}
                source="task"
              >
                <span />
              </TranslatableText>
            )}
          </form>
          {!packing && (
            <div className="my-2 flex flex-wrap items-center gap-2 text-muted-foreground">
              {assigned ? (
                <>
                  <MemberAvatar
                    icon={assigned.avatar_icon}
                    color={assigned.avatar_color}
                  />
                  {assigned.name}
                </>
              ) : (
                t.unassigned
              )}
              {item.due_date ? (
                <time className="ml-auto flex items-center gap-1">
                  <CalendarDays size={15} />
                  {item.due_date}
                </time>
              ) : (
                <span className="ml-auto">{t.noDue}</span>
              )}
            </div>
          )}
        </>
      )}
      <FormSheet
        title={item ? t.edit : packing ? t.addPacking : t.addTodo}
        mode={item ? "edit" : "add"}
        closeLabel={t.close}
        pending={pending}
      >
        <form
          key={JSON.stringify([title, item?.assignee_id, item?.due_date])}
          method="post"
          onSubmit={submit}
          className="grid gap-4"
        >
          <label>
            {t.itemName}
            <Input name="title" required maxLength={120} defaultValue={title} />
          </label>
          {!packing && (
            <>
              <label>
                {t.assignee}
                <select
                  name="assignee_id"
                  defaultValue={item?.assignee_id ?? ""}
                >
                  <option value="">{t.unassigned}</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <DueDate initial={item?.due_date ?? ""} t={t} />
            </>
          )}
          {creator && (
            <p className="flex items-center gap-2">
              {t.createdBy}
              <MemberAvatar
                icon={creator.avatar_icon}
                color={creator.avatar_color}
              />
              {creator.name}
            </p>
          )}
          <button className="primary" name="action" value="save">
            {t.save}
          </button>
          {item && (
            <button
              formNoValidate
              className="p-2 text-red-700"
              name="action"
              value="delete"
            >
              {t.remove}
            </button>
          )}
        </form>
        {failed === "sheet" && <p role="alert">{t.failed}</p>}
      </FormSheet>
      {template && (
        <form method="post" onSubmit={submit}>
          <button
            className="mt-3 block w-full rounded-full bg-white p-3 font-semibold text-accent-foreground"
            name="action"
            value="template"
          >
            {t.useTemplate}
          </button>
        </form>
      )}
      {failed === "inline" && <p role="alert">{t.failed}</p>}
    </fieldset>
  );
}
