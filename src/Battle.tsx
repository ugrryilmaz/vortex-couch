import { Artwork } from "./Artwork";
import { MoveType, moveType } from "./MoveType";
import {
  ArrowRight,
  Backpack,
  Check,
  Circle,
  Crosshair,
  Flag,
  ScrollText,
  Shield,
  Sword,
  Swords,
  UsersRound,
} from "lucide-react";
import type { Action, Surface, Contact } from "./surface";
import "./battle.css";

type BattleProps = {
  surface: Surface;
  active: string;
  onChoose: (action: Action, contact?: Contact) => void;
  contactMarker?: React.RefObject<HTMLSpanElement | null>;
  onFocus: (id: string) => void;
};

const phase = {
  page: "Battle",
  team: "Team selection",
  attack: "Choose an action",
  turn: "Turn report",
  result: "Battle result",
};

function Status({
  text,
  enemy = false,
  media,
}: {
  text: string;
  enemy?: boolean;
  media?: string;
}) {
  // Only split the site's text for presentation. Never infer a maximum HP.
  const stats = text.search(/\b(?:level|lvl?|hp)\b[.:\s]*\d/i);
  const hp = text.match(/\bhp\b[:\s]*(\d+)\s*\/\s*(\d+)/i);
  const Icon = enemy ? Crosshair : Shield;
  return (
    <div className={enemy ? "battle-side opponent" : "battle-side"}>
      <Artwork label={text} media={media} kind="pokemon" />
      <div className="battle-tag">
        <Icon aria-hidden />
        {enemy ? "Opponent" : "Your side"}
      </div>
      <div className="battle-name">
        {stats > 0 ? text.slice(0, stats) : text}
      </div>
      {stats > 0 && <div className="battle-stats">{text.slice(stats)}</div>}
      {hp && Number(hp[2]) > 0 && Number(hp[1]) <= Number(hp[2]) && (
        <progress aria-hidden value={Number(hp[1])} max={Number(hp[2])} />
      )}
    </div>
  );
}

export function Battle({
  surface,
  active,
  onChoose,
  onFocus,
  contactMarker,
}: BattleProps) {
  const { title, lines, kind, actions, player, enemy } = surface;
  const busy = surface.busy || surface.submitting;
  const PhaseIcon = kind === "result" ? Flag : Swords;
  const report = kind === "turn" || kind === "result";
  const groups = new Map<string, Action[]>();
  for (const action of actions) {
    const name = action.group || "";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(action);
  }

  const notes = lines.length > 0 && (
    <div className="battle-notes" role="status">
      {lines.map((line, index) => (
        <p key={index}>{line}</p>
      ))}
    </div>
  );
  const showReport = report || lines.length > 3;

  return (
    <div className="battle" aria-busy={busy}>
      <div className="battle-summary">
        <div className="battle-heading">
          <div className="battle-tag">
            <PhaseIcon aria-hidden />
            {phase[kind]}
          </div>
          <h2>{title || "Battle"}</h2>
        </div>
        {enemy && <Status enemy text={enemy} media={surface.enemyMedia} />}
        {player && <Status text={player} media={surface.playerMedia} />}
        {!showReport && notes}
      </div>
      <div className="battle-controls">
        {showReport && notes && (
          <div className="battle-report">
            <h3>
              <ScrollText aria-hidden />
              Battle log
            </h3>
            {notes}
          </div>
        )}
        {[...groups].map(([name, group]) => {
          const Icon =
            name === "Team" ? UsersRound : name === "Items" ? Backpack : Sword;
          return (
            <div key={name} className="battle-group" data-group={name}>
              {name && (
                <h3>
                  <Icon aria-hidden />
                  {name}
                </h3>
              )}
              {group.map((a) => {
                const toggle = a.type === "choice" || a.type === "check";
                const Marker = toggle
                  ? a.selected
                    ? Check
                    : Circle
                  : ArrowRight;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={
                      a.type === "button" ? "battle-command" : "battle-option"
                    }
                    data-action={a.id}
                    data-active={active === a.id}
                    aria-pressed={toggle ? !!a.selected : undefined}
                    disabled={busy || a.disabled}
                    onClick={(e) => {
                      if (a.type !== "button" || !e.detail) return onChoose(a);
                      const box = e.currentTarget.getBoundingClientRect();
                      onChoose(a, {
                        x: (e.clientX - box.left) / box.width,
                        y: (e.clientY - box.top) / box.height,
                      });
                    }}
                    onMouseMove={() => !a.disabled && !busy && onFocus(a.id)}
                  >
                    {name === "Moves" &&
                    toggle &&
                    moveType(a.label, a.moveHint) ? (
                      <MoveType name={a.label} hint={a.moveHint} />
                    ) : (
                      (a.media ||
                        (toggle && ["Team", "Items"].includes(name))) && (
                        <Artwork
                          label={a.label}
                          media={a.media}
                          kind={
                            name === "Team"
                              ? "pokemon"
                              : name === "Items"
                                ? "items"
                                : undefined
                          }
                        />
                      )
                    )}
                    <span>
                      <span className="battle-label">{a.label}</span>
                      {a.detail && (
                        <span className="battle-detail">{a.detail}</span>
                      )}
                    </span>
                    {contactMarker &&
                      a.type === "button" &&
                      active === a.id &&
                      /^(attack|use (?:an? )?item|continue|start (?:the )?battle|fight)\b/i.test(
                        a.label,
                      ) && (
                        <span className="battle-contact" aria-hidden>
                          Right stick
                          <span>
                            <span ref={contactMarker} />
                          </span>
                        </span>
                      )}
                    <Marker aria-hidden />
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
