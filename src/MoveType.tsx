import {
  Atom,
  Bug,
  CircleDot,
  Droplet,
  Eye,
  Feather,
  Flame,
  Ghost,
  Hexagon,
  Leaf,
  Moon,
  Mountain,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";
import moveTypes from "./move-types.json";
import "./move-type.css";

const types = {
  normal: [CircleDot, "#c5c1bb"],
  fighting: [Swords, "#ff806f"],
  flying: [Feather, "#b4b9ff"],
  poison: [Skull, "#da92f1"],
  ground: [Mountain, "#eabb79"],
  rock: [Hexagon, "#d2bb76"],
  bug: [Bug, "#bfd764"],
  ghost: [Ghost, "#bb9bfd"],
  steel: [Shield, "#abbfcf"],
  fire: [Flame, "#ff895c"],
  water: [Droplet, "#76bdff"],
  grass: [Leaf, "#8fdb84"],
  electric: [Zap, "#f4d561"],
  psychic: [Eye, "#ff8fab"],
  ice: [Snowflake, "#88e3ea"],
  dragon: [Atom, "#9f9aff"],
  dark: [Moon, "#c7b3a9"],
  fairy: [Sparkles, "#f9a9d7"],
} as const;
type ElementName = keyof typeof types;
const valid = (key: string): key is ElementName => Object.hasOwn(types, key);

// Prefer explicit site labels and typed variants such as Hidden Power (Bug).
// Local fallback uses the move identifier and type_id fields from PokéAPI.
export function moveType(label: string, hint?: string) {
  const name = label
    .split(/\s+(?:Power|Price|Accuracy|PP)\s*:/i)[0]
    .trim()
    .toLowerCase();
  const prefix = hint?.trim().toLowerCase() || "";
  if (valid(prefix)) return prefix;
  const suffix = name.match(/\(([a-z]+)\)$/)?.[1];
  if (suffix) return valid(suffix) ? suffix : undefined;
  const key = name.replace(/[^a-z0-9]/g, "");
  if (!Object.hasOwn(moveTypes, key)) return;
  const type = moveTypes[key as keyof typeof moveTypes];
  if (valid(type)) return type;
}

export function MoveType({ name, hint }: { name: string; hint?: string }) {
  const type = moveType(name, hint);
  if (!type) return null;
  const [Icon, color] = types[type];
  const label = type.charAt(0).toUpperCase() + type.slice(1);
  return (
    <span
      className="move-type"
      data-element={type}
      title={label}
      role="img"
      aria-label={label + " type"}
      style={{ color }}
    >
      <Icon aria-hidden strokeWidth={2.4} />
    </span>
  );
}
