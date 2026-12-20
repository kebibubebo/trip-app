"use client";
import { DateInput } from "./trip-date";
import { FormSheet } from "./ui/form-sheet";
import { TranslatableText } from "./translatable-text";

import { useState, type FormEvent } from "react";
import { Check, CalendarDays, Trash2, MessageSquare } from "lucide-react";
import { changeChecklist } from "@/app/checklist";
import { isChecked, type ChecklistItem } from "@/lib/domain/checklist";
import type { Dictionary } from "@/lib/i18n";
import { MemberAvatar } from "./member-avatar";
import { Input } from "./ui/input";

function DueDate({ initial, t }: { initial: string; t: Dictionary }) {
  const [none, setNone] = useState(!initial);
  return (
    <div>
      <label>
        {t.due}
        <DateInput
          name="due_date"
          defaultValue={initial}
          required={!none}
          disabled={none}
        />
      </label>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={none}
          onChange={(e) => setNone(e.target.checked)}
        />
        {t.noDue}
      </label>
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
  hasMemo,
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
  hasMemo: boolean;
}) {
  const [revision, setRevision] = useState(0);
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
      if (!item) setRevision((n) => n + 1);
      sheet?.close();
    } catch {
      setFailed(errorTarget);
    } finally {
      setPending(false);
    }
  }
  return (
    <fieldset disabled={pending} className={item ? "check-row" : "check-add"}>
      {item && (
        <>
          <form
            method="post"
            onSubmit={submit}
            className="flex min-w-0 flex-wrap items-center"
          >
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
              className="flex min-w-0 items-center gap-2 py-1 text-left font-bold"
            >
              <span
                className={
                  checked
                    ? "grid size-5 shrink-0 place-items-center rounded-md bg-stone-400 text-white"
                    : "size-5 shrink-0 rounded-md border-2 border-border"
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
          <form
            className="col-start-3 row-start-1"
            method="post"
            onSubmit={submit}
          >
            <button
              className="icon-button hover:text-red-700"
              name="action"
              value="delete"
              aria-label={t.remove}
              title={t.remove}
            >
              <Trash2 size={16} />
            </button>
          </form>
          <div className="col-span-full flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {!packing && (
              <>
                {assigned ? (
                  <span className="inline-flex items-center gap-1">
                    <MemberAvatar
                      small
                      icon={assigned.avatar_icon}
                      color={assigned.avatar_color}
                    />
                    {assigned.name}
                  </span>
                ) : (
                  t.unassigned
                )}
                <time className="flex items-center gap-1">
                  <CalendarDays size={14} />
                  {item.due_date?.replaceAll("-", ".") ?? t.noDue}
                </time>
                {item.memo && (
                  <div className="flex min-w-0 items-center gap-1">
                    <MessageSquare className="shrink-0" size={14} />
                    <TranslatableText
                      t={t}
                      access={access}
                      id={item.id}
                      text={item.memo}
                      source="taskMemo"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
      <FormSheet
        iconOnly={!!item}
        title={item ? t.edit : packing ? t.addPacking : t.addTodo}
        mode={item ? "edit" : "add"}
        closeLabel={t.close}
        pending={pending}
      >
        <form
          key={JSON.stringify([
            revision,
            title,
            item?.assignee_id,
            item?.due_date,
            item?.memo,
          ])}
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
              {hasMemo && (
                <label>
                  {t.taskMemo}
                  <Input
                    name="memo"
                    maxLength={500}
                    defaultValue={item?.memo ?? ""}
                  />
                </label>
              )}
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
        </form>
        {failed === "sheet" && <p role="alert">{t.failed}</p>}
        {template && (
          <form method="post" onSubmit={submit}>
            <button
              className="mt-3 block w-full rounded-full bg-accent p-3 font-semibold text-accent-foreground"
              name="action"
              value="template"
            >
              {t.useTemplate}
            </button>
          </form>
        )}
      </FormSheet>
      {failed === "inline" && <p role="alert">{t.failed}</p>}
    </fieldset>
  );
}
