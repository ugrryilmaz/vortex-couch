import {
  ArrowUpRight,
  ArrowRightLeft,
  ChevronDown,
  ChevronRight,
  CircleArrowUp,
  LayoutGrid,
  Pencil,
  Search,
  Swords,
  Tag,
  TriangleAlert,
  Users,
} from "lucide-react";
import { Artwork } from "./Artwork";
import { MoveType } from "./MoveType";
import type { Action, Surface } from "./surface";
import "./roster.css";

export function rosterActions(s: Surface, index: number): Action[] {
  if (!s.roster) return s.actions;
  const members = s.roster.map((m, i): Action => ({
    id: "member-" + i,
    label: m.name,
    type: "button",
    teamRole: "member",
    member: i,
  }));
  const actions = s.actions.filter(
    (a) =>
      a.teamRole !== "current" &&
      a.teamRole !== "face" &&
      (a.member === undefined || a.member === index),
  );
  return [...members, ...actions];
}
function describe(a: Action) {
  if (a.teamRole === "link")
    return ["Open Pokémon page", ArrowUpRight] as const;
  if (/^change .*attacks$/i.test(a.label))
    return ["Change attacks", Swords] as const;
  if (/^evolve\b/i.test(a.label)) return ["Evolve", CircleArrowUp] as const;
  if (/^edit pok.mon/i.test(a.label)) return ["Edit Pokémon", Pencil] as const;
  if (/change slot/i.test(a.label))
    return ["Change slot", ArrowRightLeft] as const;
  if (/^put .* up for trade$/i.test(a.label))
    return ["List for trade", ArrowRightLeft] as const;
  if (/^sell pok.mon$/i.test(a.label)) return ["Sell", Tag] as const;
  if (/^release pok.mon$/i.test(a.label))
    return ["Release", TriangleAlert] as const;
  return [a.label, ArrowUpRight] as const;
}
function navigation(a: Action) {
  if (a.type === "select") return [a.label, ChevronDown] as const;
  if (a.type === "text")
    return [
      /^search for a pok.mon$/i.test(a.label) ? "Pokémon name" : a.label,
      Pencil,
    ] as const;
  if (a.label === "Search") return [a.label, Search] as const;
  return [a.label, ArrowUpRight] as const;
}
export function Roster({
  surface: s,
  index,
  actions,
  active,
  onChoose,
  onFocus,
}: {
  surface: Surface;
  index: number;
  actions: Action[];
  active: string;
  onChoose: (a: Action) => void;
  onFocus: (id: string) => void;
}) {
  const member = s.roster![index];
  const HeadingIcon = s.collection ? LayoutGrid : Users;
  const slot = String(index + 1).padStart(2, "0");
  const attackIndex = member.stats.findIndex((l) => /^attacks:?$/i.test(l));
  const stats =
    attackIndex < 0 ? member.stats : member.stats.slice(0, attackIndex);
  const attacks = attackIndex < 0 ? [] : member.stats.slice(attackIndex + 1);
  const button = (a: Action) => ({
    "data-action": a.id,
    disabled: a.disabled || s.busy,
    className: a.id === active ? "hot" : "",
    onClick: () => onChoose(a),
    onMouseMove: () => !a.disabled && onFocus(a.id),
  });
  return (
    <div className={s.collection ? "roster collection" : "roster"}>
      <div className="roster-bar">
        <h2>
          <HeadingIcon />
          {s.collection ? "All Pokémon" : "My team"}
        </h2>
        <nav
          className={s.collection ? "reader-scroll" : undefined}
          aria-label={
            s.collection ? "Collection navigation" : "Team navigation"
          }
        >
          {!s.collection && <span aria-current="page">View Team</span>}
          {actions
            .filter((a) => a.teamRole === "nav")
            .map((a) => {
              const [label, Icon] = navigation(a);
              return (
                <button key={a.id} {...button(a)}>
                  <span>
                    {label}
                    {a.type === "select" && a.detail && <span>{a.detail}</span>}
                  </span>
                  <Icon />
                </button>
              );
            })}
        </nav>
      </div>
      <div className="roster-body">
        <div
          className="roster-list reader-scroll"
          aria-label={s.collection ? "Pokémon on this page" : "Team members"}
        >
          {actions
            .filter((a) => a.teamRole === "member")
            .map((a) => {
              const i = a.member!,
                m = s.roster![i];
              return (
                <button
                  key={a.id}
                  {...button(a)}
                  data-member={i}
                  aria-pressed={i === index}
                >
                  <span className="roster-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <Artwork label={m.name} kind="pokemon" media={m.media} />
                  <span>
                    <b>{m.name}</b>
                    <span>{m.stats[0]}</span>
                  </span>
                  <ChevronRight />
                </button>
              );
            })}
        </div>
        <div className="roster-detail reader-scroll" key={index}>
          {s.teamNotes?.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          <h3>{member.name}</h3>
          <div className="roster-stats">
            {stats.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </div>
          {attacks.length > 0 && (
            <>
              <small>
                <Swords />
                Attacks
              </small>
              <div className="roster-moves">
                {attacks.map((line, i) => (
                  <span key={i}>
                    <MoveType name={line} hint={member.moveHints?.[i]} />
                    {line}
                  </span>
                ))}
              </div>
            </>
          )}
          <small>
            Manage {member.name}
            {s.collection && " · #" + slot}
          </small>
          <div className="roster-controls">
            {actions
              .filter((a) => a.teamRole !== "member" && a.teamRole !== "nav")
              .map((a) => {
                const [label, Icon] = describe(a);
                const End = a.type === "select" ? ChevronDown : ChevronRight;
                return (
                  <button
                    key={a.id}
                    {...button(a)}
                    data-warning={
                      s.collection && /^(put|sell|release)\b/i.test(a.label)
                        ? true
                        : undefined
                    }
                    aria-label={
                      label +
                      " · " +
                      member.name +
                      (s.collection ? " · #" + slot : "")
                    }
                  >
                    <Icon />
                    <span>
                      {label}
                      {a.type === "select" &&
                        a.detail &&
                        a.detail !== a.label && <span>{a.detail}</span>}
                    </span>
                    <End />
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
