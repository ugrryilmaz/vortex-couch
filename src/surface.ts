export type Action = {
  id: string;
  label: string;
  media?: string;
  detail?: string;
  context?: string;
  column?: string;
  section?: string;
  unavailable?: string;
  warning?: boolean;
  unitPrice?: string;
  inBag?: string;
  group?: string;
  moveHint?: string;
  member?: number;
  teamRole?: "nav" | "current" | "face" | "link" | "member";
  type: "button" | "choice" | "text" | "select" | "check";
  selected?: boolean;
  disabled?: boolean;
  options?: string[];
};
export type Surface = {
  rev: string;
  kind: "page" | "team" | "attack" | "turn" | "result";
  title: string;
  lines: string[];
  collection?: boolean;
  roster?: {
    name: string;
    stats: string[];
    media?: string;
    moveHints?: (string | undefined)[];
  }[];
  teamNotes?: string[];
  lineMedia?: Record<number, string>;
  lineItems?: Record<number, number>;
  actions: Action[];
  enemy?: string;
  enemyMedia?: string;
  playerMedia?: string;
  player?: string;
  busy?: boolean;
  submitting?: boolean;
  feedback?: string;
  alert?: string;
};
export type State = {
  hasPage: boolean;
  canRemember: boolean;
  remember: boolean;
  saved: boolean;
  signingOut: boolean;
  signedIn: boolean;
  playing: boolean;
  zoom: number;
  mode: string;
  error: string;
  last: string;
  loading: boolean;
  fullscreen: boolean;
  view: "pending" | "map" | "auth" | "couch";
  surface: Surface | null;
};
declare global {
  interface Window {
    couch?: {
      artIndex: () => Promise<string[]>;
      artRead: (key: string) => Promise<string | null>;
      layout: (v: {
        id: string;
        seq: number;
        slots: { key: string; x: number; y: number; d: number }[];
      }) => void;
      paint: (
        fn: (v: { id: string; seq: number; visible: string[] }) => void,
      ) => () => void;
      send: (
        cmd: string,
        arg?: string | { id: string; rev: string; value?: string },
      ) => void;
      listen: (fn: (s: State) => void) => () => void;
    };
  }
}
