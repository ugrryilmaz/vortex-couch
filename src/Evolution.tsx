import { ArrowRight, Check, ChevronsUp } from "lucide-react";
import { Artwork } from "./Artwork";
import { MoveType, moveType } from "./MoveType";
import type { Action, EvolutionData } from "./surface";
import "./evolution.css";

export function evolutionResult(
  { before, after }: EvolutionData,
  replace: boolean,
) {
  const changes = before.moves.flatMap(({ label }, i) => {
    const next = after.moves[i].label;
    if (label === next) return [];
    return [replace ? `Replace ${label} with ${next}` : `Keep ${label}`];
  });
  return changes.join(" · ") || "Both forms have the same attacks";
}

export function Evolution({
  data,
  actions,
  active,
  onChoose,
  onFocus,
}: {
  data: EvolutionData;
  actions: Action[];
  active: string;
  onChoose: (action: Action) => void;
  onFocus: (id: string) => void;
}) {
  const { before, after, toggleId, submitId, notes } = data;
  const toggle = actions[Number(toggleId)];
  const submit = actions[Number(submitId)];
  const replace = !!toggle.selected;
  const control = (action: Action, name: string) => ({
    "data-action": action.id,
    className: name + (active === action.id ? " hot" : ""),
    disabled: action.disabled,
    onMouseMove: () => !action.disabled && onFocus(action.id),
    onClick: () => onChoose(action),
  });
  return (
    <div className="evolution reader-scroll">
      <h2>Evolution</h2>
      {notes.map((note, i) => (
        <div key={i}>{note}</div>
      ))}
      <div className="evolution-comparison">
        {[before, after].map((side, index) => (
          <div key={index} className="evolution-side">
            <div className="evolution-form">
              <Artwork label={side.name} media={side.media} kind="pokemon" />
              <div>
                <small>{index ? "EVOLVED FORM" : "CURRENT FORM"}</small>
                <h3>{side.name}</h3>
              </div>
              {index === Number(replace) && (
                <span className="evolution-selected">
                  <Check /> Selected attacks
                </span>
              )}
            </div>
            {side.moves.map(({ label, hint }, i) => (
              <div
                key={i}
                className={
                  "evolution-move" +
                  (before.moves[i].label !== after.moves[i].label
                    ? " changed"
                    : "")
                }
              >
                <MoveType name={label} hint={hint} />
                {label}
                <span className="evolution-type">{moveType(label, hint)}</span>
              </div>
            ))}
          </div>
        ))}
        <ArrowRight className="evolution-arrow" aria-hidden />
      </div>
      <div className="evolution-controls">
        <button
          {...control(toggle, "evolution-toggle")}
          role="switch"
          aria-checked={replace}
          aria-label={toggle.label}
          aria-describedby="evolution-result"
        >
          <span>
            {toggle.label}
            <span id="evolution-result">{evolutionResult(data, replace)}</span>
          </span>
          {replace ? "On" : "Off"}
          <span className="evolution-switch" aria-hidden />
        </button>
        <button {...control(submit, "evolution-submit")}>
          <ChevronsUp /> Evolve
        </button>
      </div>
    </div>
  );
}
