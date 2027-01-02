import { Artwork, usePageImages } from "./Artwork";
import React, { useState, useLayoutEffect, useRef } from "react";
import {
  ArrowUpRight,
  BookOpenText,
  Check,
  ChevronDown,
  Circle,
  ListFilter,
  LockKeyhole,
  ShoppingCart,
  Tag,
  Search,
  Swords,
  TriangleAlert,
  NotebookText,
  PencilLine,
  RefreshCcw,
} from "lucide-react";
import type { Surface, Action, Contact } from "./surface";
import { Battle } from "./Battle";
import { Evolution, evolutionResult } from "./Evolution";
import { Roster, rosterActions } from "./Roster";
import { MoveType, moveType } from "./MoveType";
import "./desk.css";
type Props = {
  surface: Surface;
  activeInput: React.RefObject<(k: string, contact?: Contact) => void>;
  contactMarker: React.RefObject<HTMLSpanElement | null>;
  perform: (a: Action, value?: string, contact?: Contact) => void;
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
function pageIcon(a: Action) {
  if (a.disabled) return LockKeyhole;
  if (a.selected) return Check;
  if (a.type === "select") return ChevronDown;
  if (a.type === "text") return PencilLine;
  if (a.type === "check" || a.type === "choice") return Circle;
  if (/^buy\b/i.test(a.label)) return ShoppingCart;
  if (/^sell\b/i.test(a.label)) return Tag;
  if (/^search$/i.test(a.label)) return Search;
  if (/^battle\b/i.test(a.label)) return Swords;
  return ArrowUpRight;
}
function Page({
  surface: s,
  active,
  onChoose,
  onFocus,
  menu,
}: {
  surface: Surface;
  active: string;
  onChoose: (a: Action) => void;
  onFocus: (id: string) => void;
  menu: () => void;
}) {
  const locked =
    !s.actions.length &&
    s.lines.some((line) =>
      /do not have access to social game features/i.test(line),
    );
  const training = s.actions.some((a) => a.section === "Training accounts");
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
          <div
            className={"reader-notes reader-scroll" + (locked ? " locked" : "")}
          >
            {locked ? (
              <>
                <LockKeyhole />
                <h3>Social features locked</h3>
              </>
            ) : training ? (
              <h3>Training accounts</h3>
            ) : (
              <NotebookText />
            )}
            {s.lines.map((line, i) => {
              if (
                training &&
                /^(search|random|training accounts?|training account your pok.mon type options)$/i.test(
                  line,
                )
              )
                return null;
              if (
                /^item (bag price purchase|quantity buy sell)$/i.test(line) &&
                s.actions.some((a) => a.unitPrice || a.column)
              )
                return null;
              const index = s.lineItems?.[i];
              const item = index == null ? undefined : s.actions[index];
              return (
                <p
                  key={i}
                  className={
                    /^Q\s*[-:]/i.test(line)
                      ? "question"
                      : line === s.alert
                        ? "alert"
                        : undefined
                  }
                >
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
            {locked && <button onClick={menu}>Back to menu</button>}
          </div>
        )}
        {s.actions.length > 0 && (
          <div className="reader-actions reader-scroll">
            {s.actions.map((a, i) => {
              const Icon = pageIcon(a);
              const context = [a.context, a.detail !== a.context && a.detail]
                .filter(Boolean)
                .join(" · ");
              return (
                <React.Fragment key={a.id}>
                  {a.section && a.section !== s.actions[i - 1]?.section && (
                    <h3>{a.section}</h3>
                  )}
                  <button
                    data-action={a.id}
                    className={a.id === active ? "hot" : ""}
                    disabled={a.disabled}
                    onMouseMove={() => !a.disabled && onFocus(a.id)}
                    onClick={() => onChoose(a)}
                  >
                    {a.group === "Moves" && moveType(a.label, a.moveHint) ? (
                      <MoveType name={a.label} hint={a.moveHint} />
                    ) : (
                      <Artwork
                        label={
                          a.media &&
                          a.context &&
                          /^(buy|sell)$/i.test(a.column || "")
                            ? a.context
                            : a.label
                        }
                        detail={a.detail}
                        media={a.media}
                      />
                    )}
                    <div>
                      {a.label}
                      {a.unitPrice ? (
                        <p>
                          {a.unitPrice} each{a.detail && ` · Qty ${a.detail}`}
                        </p>
                      ) : (
                        context && <p>{context}</p>
                      )}
                      {a.disabled && !s.busy && (
                        <p>{a.unavailable || "Unavailable"}</p>
                      )}
                    </div>
                    <Icon />
                  </button>
                </React.Fragment>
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
  contactMarker,
  perform,
  menu,
  pad,
  refresh,
}: Props) {
  usePageImages(s.mediaRev ?? s.rev);
  const [member, setMember] = useState(0);
  const index = s.roster?.[member] ? member : 0;
  const actions = rosterActions(s, index);
  const pickable = actions.filter((a) => !a.disabled);
  const [focus, F] = useState(""),
    [editor, edit] = useState<(Action & { openedAt: string }) | null>(null),
    [pos, P] = useState(0),
    [hint, note] = useState("");
  const [waiting, setWaiting] = useState("");
  const [confirm, setConfirm] = useState<{
    action: Action;
    rev: string;
    proceed: boolean;
  } | null>(null);
  useLayoutEffect(() => {
    if (!waiting) return;
    if (waiting !== s.rev) {
      setWaiting("");
      note("");
      return;
    }
    const timeout = setTimeout(() => {
      setWaiting("");
      note("No visible change. Refresh to check.");
    }, 2200);
    return () => clearTimeout(timeout);
  }, [waiting, s.rev]);
  const text = useRef<HTMLInputElement>(null);
  const active = pickable.some((a) => a.id === focus)
    ? focus
    : (
        pickable.find((a) => a.id === s.evolution?.toggleId) ||
        pickable.find((a) => a.selected) ||
        pickable[0]
      )?.id || "";
  const action = pickable.find((a) => a.id === active);
  const pending = useRef<{
    rev: string;
    next: Action;
    choice: Action;
  } | null>(null);
  const focusChange = (id: string) => {
    F(id);
    if (id !== focus) note("");
  };
  useLayoutEffect(() => {
    setConfirm(null);
    // A reordered card can inherit a previous action's numeric ID.
    // Return to a local selection before accepting another command.
    if (s.roster && focus && !focus.startsWith("member-")) F("member-" + index);
    if (pending.current && s.rev !== pending.current.rev) {
      const { choice, next } = pending.current;
      const selected = s.actions.find(
        (a) =>
          a.group === choice.group && a.selected && a.label === choice.label,
      );
      const buttons = s.actions.filter(
        (a) =>
          a.type === "button" &&
          a.group === next.group &&
          a.label === next.label &&
          !a.disabled,
      );
      F(selected && buttons.length === 1 ? buttons[0].id : selected?.id || "");
      pending.current = null;
    }
    if (
      editor &&
      (editor.member !== undefined ||
        editor.context ||
        !s.actions.some(
          (a) =>
            a.id === editor.id &&
            a.member === editor.member &&
            a.context === editor.context &&
            a.column === editor.column &&
            a.label === editor.label &&
            a.type === editor.type &&
            JSON.stringify(a.options) === JSON.stringify(editor.options),
        ))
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
  const openControls = (i: number) => {
    setMember(i);
    const first = rosterActions(s, i).find(
      (b) => b.member === i && b.teamRole !== "member" && !b.disabled,
    );
    if (first) focusChange(first.id);
  };
  const choose = (a: Action, contact?: Contact) => {
    if (s.submitting || s.busy || a.disabled) return;
    focusChange(a.id);
    if (a.teamRole === "member" && a.member != null) {
      if (a.member === index) openControls(a.member);
      else setMember(a.member);
      return;
    }
    if (waiting) return;
    if (a.warning) {
      setConfirm({ action: a, rev: s.rev, proceed: false });
      return;
    }
    if (a.type === "text" || a.type === "select") {
      P(Math.max(0, a.options?.indexOf(a.detail || "") ?? 0));
      edit({ ...a, openedAt: s.rev });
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
    pending.current = submit
      ? {
          rev: s.rev,
          next: submit,
          choice: a,
        }
      : null;
    if (
      s.kind === "page" &&
      (a.type === "button" || a.id === s.evolution?.toggleId)
    )
      setWaiting(s.rev);
    perform(a, undefined, contact);
  };
  const resolveConfirm = (proceed: boolean) => {
    setConfirm(null);
    if (!proceed || !confirm || confirm.rev !== s.rev || s.busy || s.submitting)
      return;
    const a = pickable.find(
      (a) =>
        a.warning &&
        a.id === confirm.action.id &&
        a.member === confirm.action.member &&
        a.label === confirm.action.label,
    );
    if (!a) return;
    setWaiting(s.rev);
    perform(a);
  };
  const apply = (i = pos) => {
    if (!editor) return;
    if (
      (editor.member !== undefined || editor.context) &&
      editor.openedAt !== s.rev
    ) {
      edit(null);
      return;
    }
    const a = pickable.find(
      (a) =>
        a.id === editor.id &&
        a.member === editor.member &&
        a.context === editor.context &&
        a.column === editor.column &&
        a.type === editor.type &&
        JSON.stringify(a.options) === JSON.stringify(editor.options) &&
        a.label === editor.label,
    );
    if (a) {
      perform(a, a.type === "text" ? text.current?.value || "" : String(i));
      if (s.roster) setWaiting(s.rev);
      else note("Field updated");
    }
    edit(null);
  };
  const scroll = (down: boolean) => {
    const containers = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".roster-detail,.roster-list,.reader-notes,.battle-controls,.battle-summary,.reader-actions,.evolution",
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
  activeInput.current = (k: string, contact?: Contact) => {
    if (confirm) {
      if (k === "Escape" || k === "F1") resolveConfirm(false);
      else if (k === "Enter") resolveConfirm(confirm.proceed);
      else if (k === "ArrowRight" || k === "ArrowLeft")
        setConfirm({ ...confirm, proceed: k === "ArrowLeft" });
      else if (k === "Tab" || k === "prev")
        setConfirm({ ...confirm, proceed: !confirm.proceed });
      return;
    }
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
    if (k === "Enter" && action) return choose(action, contact);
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
      if (s.roster && action?.teamRole === "member" && k === "ArrowRight")
        return openControls(action.member!);
      const next = directional(active, k);
      if (
        s.roster &&
        k === "ArrowLeft" &&
        action?.member !== undefined &&
        action.teamRole !== "member" &&
        (!next || next.startsWith("member-"))
      )
        return focusChange("member-" + index);
      if (next) focusChange(next);
      else if (k === "ArrowUp" || k === "ArrowDown") scroll(k === "ArrowDown");
    }
  };
  const view = { surface: s, active, onChoose: choose, onFocus: focusChange };
  return (
    <>
      <div className="desk-body">
        {s.evolution ? (
          <Evolution {...view} actions={s.actions} data={s.evolution} />
        ) : s.roster ? (
          <Roster {...view} actions={actions} index={index} />
        ) : s.kind === "page" ? (
          <Page {...view} menu={menu} />
        ) : (
          <Battle {...view} contactMarker={pad ? contactMarker : undefined} />
        )}
      </div>
      <footer>
        <button onClick={menu}>
          <kbd>{pad ? "○" : "Esc"}</kbd> Menu
        </button>
        <div className="desk-hint" role="status" aria-live="polite">
          {s.feedback ||
            (s.busy || waiting
              ? "Waiting for Vortex…"
              : hint ||
                (action?.teamRole === "member"
                  ? "Select to view Pokémon"
                  : action?.type === "choice"
                    ? "Choose first, then confirm"
                    : !pickable.length
                      ? "Read only"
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
          {s.evolution && action
            ? action.type === "check"
              ? "Toggle"
              : "Review"
            : pickable.length
              ? "Select"
              : "Menu"}
        </div>
      </footer>
      {confirm && confirm.rev === s.rev && (
        <aside
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-action"
        >
          <article className="vc-editor">
            <small>
              <TriangleAlert /> Confirm action
            </small>
            <h2 id="confirm-action">
              {s.evolution
                ? `Evolve ${s.evolution.before.name} into ${s.evolution.after.name}`
                : confirm.action.label}
              ?
            </h2>
            <p>
              {s.evolution
                ? evolutionResult(
                    s.evolution,
                    !!s.actions[Number(s.evolution.toggleId)].selected,
                  )
                : confirm.action.member != null
                  ? [
                      s.roster?.[confirm.action.member]?.name,
                      "#" + String(confirm.action.member + 1).padStart(2, "0"),
                      s.roster?.[confirm.action.member]?.stats[0],
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : confirm.action.context || confirm.action.detail}
            </p>
            <p>This will send the action to Vortex.</p>
            <div className="vc-editor-bottom">
              <button
                className={confirm.proceed ? "hot" : ""}
                onClick={() => resolveConfirm(true)}
              >
                Continue
              </button>
              <button
                className={confirm.proceed ? "" : "hot"}
                onClick={() => resolveConfirm(false)}
              >
                Cancel
              </button>
            </div>
          </article>
        </aside>
      )}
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
            <h2>
              {editor.label}
              {editor.context && " · " + editor.context}
              {s.roster &&
                editor.member != null &&
                " · " + s.roster[editor.member]?.name}
            </h2>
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
