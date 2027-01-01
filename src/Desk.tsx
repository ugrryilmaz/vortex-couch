import { Artwork, usePageImages } from "./Artwork";
import React, { useState, useLayoutEffect, useRef } from "react";
import {
  ArrowUpRight,
  BookOpenText,
  Check,
  ChevronDown,
  Circle,
  ListFilter,
  NotebookText,
  PencilLine,
  RefreshCcw,
} from "lucide-react";
import type { Surface, Action } from "./surface";
import { Battle } from "./Battle";
import "./desk.css";
type Props = {
  surface: Surface;
  activeInput: React.RefObject<(k: string) => void>;
  perform: (a: Action, value?: string) => void;
  menu: () => void;
  refresh?: () => void;
  pad: boolean;
};

const controls = () =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>(
      "[data-action]:not(:disabled)",
    ),
  );
function directional(id: string, key: string) {
  const all = controls();
  const current = all.find((el) => el.dataset.action === id);
  if (!current) return all[0]?.dataset.action;
  const dx = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
  const dy = key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0;
  const box = current.getBoundingClientRect();
  let target: string | undefined,
    cost = Infinity;
  for (const el of all) {
    if (el === current) continue;
    const b = el.getBoundingClientRect();
    const x = b.x - box.x + (b.width - box.width) / 2,
      y = b.y - box.y + (b.height - box.height) / 2;
    const advance = x * dx + y * dy;
    if (advance < 2) continue;
    const across = Math.abs(y * dx + x * dy);
    const gap = Math.max(
      0,
      across - (dx ? box.height + b.height : box.width + b.width) / 2,
    );
    if (
      (dx && gap > 1) ||
      (dy && b.top < box.bottom - 1 && box.top < b.bottom - 1)
    )
      continue;
    const score = advance + gap * 4 + across * 0.24;
    if (score < cost) {
      cost = score;
      target = el.dataset.action;
    }
  }
  return target;
}
function Page({
  surface: s,
  active,
  onChoose,
  onFocus,
}: {
  surface: Surface;
  active: string;
  onChoose: (a: Action) => void;
  onFocus: (id: string) => void;
}) {
  return (
    <div className="reader">
      <div className="reader-header">
        <small>
          <BookOpenText />
          VORTEX
        </small>
        <h2>{s.title}</h2>
      </div>
      <div className="reader-area">
        {s.lines.length > 0 && (
          <div className="reader-notes reader-scroll">
            <NotebookText />
            {s.lines.map((line, i) => {
              const index = s.lineItems?.[i];
              const item = index == null ? undefined : s.actions[index];
              return (
                <p key={i}>
                  <Artwork
                    label={item?.label ?? line}
                    media={s.lineMedia?.[i]}
                  />
                  {item?.inBag && item.unitPrice
                    ? `${item.label} · In bag ${item.inBag} · ${item.unitPrice}`
                    : line}
                </p>
              );
            })}
          </div>
        )}
        {s.actions.length > 0 && (
          <div className="reader-actions reader-scroll">
            {s.actions.map((a) => {
              const Icon = a.selected
                ? Check
                : a.type === "select"
                  ? ChevronDown
                  : a.type === "text"
                    ? PencilLine
                    : a.type === "check" || a.type === "choice"
                      ? Circle
                      : ArrowUpRight;
              return (
                <button
                  data-action={a.id}
                  key={a.id}
                  className={a.id === active ? "hot" : ""}
                  disabled={a.disabled}
                  onMouseMove={() => !a.disabled && onFocus(a.id)}
                  onClick={() => onChoose(a)}
                >
                  <Artwork label={a.label} detail={a.detail} media={a.media} />
                  <div>
                    {a.label}
                    {a.unitPrice ? (
                      <p>
                        {a.unitPrice} each{a.detail && ` · Qty ${a.detail}`}
                      </p>
                    ) : (
                      a.detail && <p>{a.detail}</p>
                    )}
                  </div>
                  <Icon />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
export function Desk({
  surface: s,
  activeInput,
  perform,
  menu,
  pad,
  refresh,
}: Props) {
  usePageImages(s.rev);
  const pickable = s.actions.filter((a) => !a.disabled);
  const [focus, F] = useState(""),
    [editor, edit] = useState<Action | null>(null),
    [pos, P] = useState(0),
    [hint, note] = useState("");
  const text = useRef<HTMLInputElement>(null);
  const active = pickable.some((a) => a.id === focus)
    ? focus
    : (pickable.find((a) => a.selected) || pickable[0])?.id || "";
  const action = pickable.find((a) => a.id === active);
  const pending = useRef<{
    rev: string;
    next?: string;
    teamLabel?: string;
  } | null>(null);
  const focusChange = (id: string) => {
    F(id);
    note("");
  };
  useLayoutEffect(() => {
    if (pending.current && s.rev !== pending.current.rev) {
      if (
        pending.current.next &&
        (!pending.current.teamLabel ||
          s.actions.some(
            (a) =>
              a.group === "Team" &&
              a.selected &&
              a.label === pending.current?.teamLabel,
          )) &&
        s.actions.some(
          (a) =>
            a.id === pending.current?.next &&
            a.type === "button" &&
            !a.disabled,
        )
      )
        F(pending.current.next);
      pending.current = null;
    }
    if (
      editor &&
      !s.actions.some(
        (a) =>
          a.id === editor.id &&
          a.label === editor.label &&
          a.type === editor.type &&
          JSON.stringify(a.options) === JSON.stringify(editor.options),
      )
    ) {
      edit(null);
    }
  }, [s.rev]);
  useLayoutEffect(() => {
    const el = controls().find((el) => el.dataset.action === active);
    if (el) {
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [active, s.busy]);
  useLayoutEffect(() => {
    if (editor?.type === "select")
      document
        .querySelector(".vc-option.hot")
        ?.scrollIntoView({ block: "nearest" });
  }, [pos, editor]);
  const choose = (a: Action) => {
    if (s.submitting || s.busy || a.disabled) return;
    focusChange(a.id);
    if (a.type === "text" || a.type === "select") {
      P(Math.max(0, a.options?.indexOf(a.detail || "") ?? 0));
      edit(a);
      return;
    }
    const submit =
      a.type === "choice" && ["team", "attack"].includes(s.kind)
        ? s.actions.find(
            (b) =>
              b.type === "button" &&
              ((a.group === "Team" && /^continue/i.test(b.label)) ||
                (a.group === "Moves" && /^attack/i.test(b.label)) ||
                (a.group === "Items" && /^use (an? )?item/i.test(b.label))),
          )
        : undefined;
    if (a.selected && submit && !submit.disabled) {
      focusChange(submit.id);
      pending.current = null;
      return;
    }
    pending.current = {
      rev: s.rev,
      next: submit?.id,
      teamLabel: a.group === "Team" ? a.label : undefined,
    };
    perform(a);
  };
  const apply = (i = pos) => {
    if (!editor) return;
    const a = pickable.find(
      (a) =>
        a.id === editor.id &&
        a.type === editor.type &&
        JSON.stringify(a.options) === JSON.stringify(editor.options) &&
        a.label === editor.label,
    );
    if (a) {
      perform(a, a.type === "text" ? text.current?.value || "" : String(i));
      note("Field updated");
    }
    edit(null);
  };
  const scroll = (down: boolean) => {
    const containers = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".reader-notes,.battle-controls,.battle-summary,.reader-actions",
      ),
    );
    const part = containers.find((el) =>
      down
        ? el.scrollHeight > el.clientHeight + el.scrollTop + 1
        : el.scrollTop > 1,
    );
    if (part)
      part.scrollBy({ top: (down ? 1 : -1) * part.clientHeight * 0.75 });
  };
  activeInput.current = (k: string) => {
    if (editor) {
      if (k === "Escape" || k === "F1") edit(null);
      else if (k === "Enter") apply();
      else if (editor.type === "select") {
        const max = (editor.options?.length || 1) - 1;
        if (k === "ArrowUp" || k === "ArrowDown")
          P(Math.max(0, Math.min(max, pos + (k === "ArrowUp" ? -1 : 1))));
        if (k === "PageDown" || k === "PageUp" || k === "q" || k === "e")
          P(
            Math.max(
              0,
              Math.min(max, pos + (k === "q" || k === "PageUp" ? -8 : 8)),
            ),
          );
      }
      return;
    }
    if (k === "Escape" || k === "F1") return menu();
    if (s.submitting) return;
    if (k === "r") {
      if (refresh) refresh();
      else window.couch?.send("inspect");
      note("Controls refreshed");
      return;
    }
    if (k === "q" || k === "e" || k === "PageDown" || k === "PageUp") {
      scroll(k === "e" || k === "PageDown");
      return;
    }
    if (s.busy) return;
    if (!pickable.length) {
      if (k === "Enter") menu();
      if (k.startsWith("Arrow"))
        scroll(k === "ArrowDown" || k === "ArrowRight");
      return;
    }
    if (k === "Enter" && action) return choose(action);
    if (k === "Tab" || k === "prev") {
      const i = pickable.findIndex((a) => a.id === active);
      const id =
        pickable[
          (i + (k === "Tab" ? 1 : -1) + pickable.length) % pickable.length
        ].id;
      focusChange(id);
      return;
    }
    if (k.startsWith("Arrow")) {
      const next = directional(active, k);
      if (next) focusChange(next);
      else if (k === "ArrowUp" || k === "ArrowDown") scroll(k === "ArrowDown");
    }
  };
  const view = { surface: s, active, onChoose: choose, onFocus: focusChange };
  return (
    <>
      <div className="desk-body">
        {s.kind === "page" ? <Page {...view} /> : <Battle {...view} />}
      </div>
      <footer>
        <button onClick={menu}>
          <kbd>{pad ? "○" : "Esc"}</kbd> Menu
        </button>
        <div className="desk-hint" role="status" aria-live="polite">
          {s.feedback ||
            (s.busy
              ? "Waiting for Vortex…"
              : hint ||
                (action?.type === "choice"
                  ? "Choose first, then confirm"
                  : !pickable.length
                    ? "No available controls"
                    : ""))}
        </div>
        <div>
          <kbd>{pad ? "L1 / R1" : "Q / E"}</kbd> Scroll
          <kbd>{pad ? "□" : "R"}</kbd>{" "}
          <button
            onClick={() => activeInput.current("r")}
            aria-label="Refresh controls"
          >
            <RefreshCcw />
          </button>
          <kbd>{pad ? "✕" : "Enter"}</kbd>
          {pickable.length ? "Select" : "Menu"}
        </div>
      </footer>
      {editor && (
        <aside>
          <article className="vc-editor">
            <small>
              <ListFilter />{" "}
              {editor.unitPrice
                ? `QUANTITY · ${editor.unitPrice} EACH`
                : editor.type === "text"
                  ? "EDIT FIELD"
                  : "CHOOSE OPTION"}
            </small>
            <h2>{editor.label}</h2>
            {editor.type === "text" ? (
              <input
                aria-label={editor.label}
                autoComplete="off"
                maxLength={4096}
                autoFocus
                ref={text}
              />
            ) : (
              <div className="reader-scroll vc-options">
                {editor.options?.map((item, i) => (
                  <button
                    key={i}
                    className={"vc-option " + (pos === i ? "hot" : "")}
                    onMouseMove={() => P(i)}
                    onClick={() => apply(i)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
            <div className="vc-editor-bottom">
              <button onClick={() => apply()}>Apply</button>
              <button onClick={() => edit(null)}>Cancel</button>
            </div>
          </article>
        </aside>
      )}
    </>
  );
}
