import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Orbit,
  Compass,
  Users,
  Backpack,
  BookOpen,
  Swords,
  Settings2,
  Store,
  Gamepad2,
  ArrowUpRight,
  Map,
  FlaskConical,
  Medal,
  Trophy,
  Target,
  Layers,
  Shield,
  MessagesSquare,
  User,
  Maximize,
  Power,
  MonitorPlay,
  LogOut,
  LogIn,
  ZoomIn,
  LayoutGrid,
  HandCoins,
  UsersRound,
  ArrowLeftRight,
  Badge,
  Route,
  Play,
  KeyRound,
} from "lucide-react";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-800.css";
import Landscape from "./Landscape";
import "./style.css";
import { clearArtwork } from "./Artwork";
import { Desk } from "./Desk";
import type { State, Contact } from "./surface";
const api = window.couch;
const groups = [
  "Home",
  "Explore",
  "Battle",
  "Pokémon",
  "Market",
  "Social",
  "System",
];
const systemTab = groups.indexOf("System");
type Card = [string, typeof Orbit, string];
const cards: Card[][] = [
  [
    ["Explore", Compass, "World map"],
    ["My team", Users, "Manage your party"],
    ["Inventory", Backpack, "Balls, items & stones"],
    ["Pokédex", BookOpen, "Species index"],
  ],
  [
    ["World map", Compass, "Explore on foot"],
    ["Area Pokémon", Map, "Local map & spawns"],
    ["Your Pokédex", BookOpen, "Regions & collections"],
    ["Members", UsersRound, "Rankings & player lists"],
    ["Graphics options", MonitorPlay, "Map quality"],
    ["Account options", Settings2, "Privacy & notifications"],
  ],
  [
    ["Gym battles", Medal, "Challenge a leader"],
    ["Leagues", Trophy, "Compete for a title"],
    ["Special battles", Target, "Unique opponents"],
    ["Season tower", Layers, "Climb the rankings"],
    ["Sidequests", Route, "Regional adventures"],
    ["Trainer battle", Swords, "Computer controlled"],
  ],
  [
    ["My team", Users, "Moves & evolution"],
    ["All Pokémon", LayoutGrid, "Browse your collection"],
    ["Change team", ArrowLeftRight, "Adjust your lineup"],
    ["Saved teams", Shield, "Choose a preset"],
    ["Pokédex", BookOpen, "Species index"],
    ["Fossil lab", FlaskConical, "Restore a fossil"],
  ],
  [
    ["Inventory", Backpack, "Items & promo codes"],
    ["Pokémart", Store, "Shop for supplies"],
    ["PokéBay", HandCoins, "Player auctions"],
    ["Trade", ArrowLeftRight, "Exchange Pokémon"],
  ],
  [
    ["Profile", User, "Trainer details"],
    ["Friends", UsersRound, "Friends & requests"],
    ["Messages", MessagesSquare, "Open inbox"],
    ["Clans", Badge, "Clan activity"],
    ["Dashboard", Map, "News & daily challenges"],
  ],
  [
    ["Sign in", LogIn, "Vortex account"],
    ["Auto sign-in", KeyRound, ""],
    ["Sign out", LogOut, "Forget on this PC"],
    ["Controls", MonitorPlay, "View bindings"],
    ["Text size", ZoomIn, ""],
    ["Map input", Gamepad2, ""],
    ["Fullscreen", Maximize, ""],

    ["Quit", Power, "Close the app"],
  ],
];
const initial: State = {
  hasPage: false,
  canRemember: false,
  remember: false,
  saved: false,
  signedIn: false,
  signingOut: false,
  playing: false,
  zoom: 1,
  view: "pending",
  surface: null,
  mode: "native",
  error: "",
  last: "",
  loading: false,
  fullscreen: false,
};
function App() {
  const [s, set] = useState(initial),
    [group, G] = useState(0),
    [idx, I] = useState(0),
    [help, H] = useState(false),
    [pad, P] = useState(false),
    [notice, N] = useState("");
  const [confirm, confirmExit] = useState(false);
  const activeInput = React.useRef<(k: string, contact?: Contact) => void>(
    () => {},
  );
  const contactMarker = React.useRef<HTMLSpanElement>(null);
  const home = group === 0;
  const list = cards[group];
  const system = group === systemTab,
    cols = system ? 4 : 3;
  const change = (g: number) => {
    G((g + groups.length) % groups.length);
    I(0);
    N("");
  };
  function choose(n: number) {
    if (s.loading) return;
    I(n);
    const name = list[n][0];
    if (name === "Controls") return H(true);
    if (name === "Sign out") return confirmExit(true);
    if (name === "Auto sign-in" && !s.canRemember)
      return N("Auto sign-in needs secure Windows storage.");
    if (!api) return N("Browser preview · Open the desktop app to connect.");
    const commands: Record<string, string> = {
      "Text size": "zoom",
      "Auto sign-in": "remember",
      "Map input": "mode",
      Fullscreen: "fullscreen",
      Quit: "quit",
    };

    if (commands[name]) api.send(commands[name]);
    else {
      if (name === "Sign in") change(0);
      api.send("open", name);
    }
  }
  function action(k: string, contact?: Contact) {
    if (s.signingOut) return;
    if (confirm) {
      if (k === "Enter") {
        api?.send("signout");
        confirmExit(false);
      } else if (k === "Escape" || k === "F1") confirmExit(false);
      return;
    }

    if (help) {
      if (["Escape", "F1", "Enter", "h"].includes(k)) H(false);
      return;
    }
    if (s.playing) {
      if (k === "h" && !document.querySelector(".vc-editor")) {
        H(true);
        return;
      }
      if (s.view === "couch" && s.surface) activeInput.current(k, contact);
      else if (k === "Escape" || k === "F1") api?.send("home");
      return;
    }
    if (k === "F1" && s.hasPage) {
      api?.send("resume");
      return;
    }
    if (k === "Tab" || k === "prev") {
      I((idx + (k === "Tab" ? 1 : -1) + list.length) % list.length);
      return;
    }
    if (k === "Escape") {
      if (!home) change(0);
      else if (s.hasPage) api?.send("resume");
    }
    if (k === "h") H(true);
    if (k === "q" || k === "e") change(group + (k === "q" ? -1 : 1));
    if (k === "Enter") choose(idx);
    if (k === "r" && s.hasPage) api?.send("resume");
    if (k === "ArrowDown")
      I(home ? Math.max(1, idx) : Math.min(idx + cols, list.length - 1));
    if (k === "ArrowUp") I(home ? 0 : Math.max(0, idx - cols));
    if (k === "ArrowLeft") I(Math.max(0, idx - 1));
    if (k === "ArrowRight") I(Math.min(list.length - 1, idx + 1));
  }
  const ref = React.useRef(action);
  ref.current = action;
  useEffect(() => {
    let wasPlaying = false;
    let prev: boolean[] | undefined,
      stick = "",
      raf = 0;
    const unsub = api?.listen((v) => {
      if (!v.signedIn) clearArtwork();
      set(v);
      if (v.playing !== wasPlaying) {
        prev = undefined;
        stick = "";
        H(false);
      }
      if (!v.playing && wasPlaying && !v.signedIn) {
        G(0);
        I(0);
      }
      wasPlaying = v.playing;
    });
    api?.send("ready");
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (
        e.target instanceof HTMLInputElement &&
        !["Enter", "Escape", "F1"].includes(e.key)
      )
        return;
      const name = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const k =
        name === "Tab" && e.shiftKey ? "prev" : name === " " ? "Enter" : name;
      if (
        [
          "Enter",
          "Escape",
          "ArrowLeft",
          "ArrowRight",
          "ArrowDown",
          "ArrowUp",
          "q",
          "e",
          "h",
          "r",
          "F1",
          "Tab",
          "prev",
          "PageUp",
          "PageDown",
        ].includes(k)
      ) {
        e.preventDefault();
        if (
          !e.repeat ||
          k.startsWith("Arrow") ||
          k.startsWith("Page") ||
          k === "Tab" ||
          k === "prev"
        )
          ref.current(k);
      }
    };
    function poll() {
      raf = requestAnimationFrame(poll);
      if (!document.hasFocus()) {
        prev = undefined;
        return;
      }
      const p = Array.from(navigator.getGamepads?.() || []).find(
        (v) => v && v.mapping === "standard",
      );
      P(!!p);
      if (!p) {
        prev = undefined;
        return;
      }
      const next = p.buttons.map((b) => b.pressed),
        [x, y] = p.axes;
      const d =
        Math.max(Math.abs(x), Math.abs(y)) < 0.55
          ? ""
          : Math.abs(x) > Math.abs(y)
            ? x > 0
              ? "ArrowRight"
              : "ArrowLeft"
            : y > 0
              ? "ArrowDown"
              : "ArrowUp";
      // The right stick belongs to the focused battle button only. Sample
      // the visible position and Cross together, without moving the OS mouse.
      let contact: Contact | undefined;
      const marker = contactMarker.current;
      if (marker) {
        const [, , rx = 0, ry = 0] = p.axes;
        const held = Math.hypot(rx, ry) > 0.18;
        const x = held ? 0.5 + rx * 0.4 : 0.5;
        const y = held ? 0.5 + ry * 0.4 : 0.5;
        const left = x * 100 + "%",
          top = y * 100 + "%";
        if (marker.style.left !== left) marker.style.left = left;
        if (marker.style.top !== top) marker.style.top = top;
        if (held) contact = { x, y };
      }
      if (prev) {
        const keys = [
          "Enter",
          "Escape",
          "r",
          "h",
          "q",
          "e",
          "prev",
          "Tab",
          "",
          "F1",
          "",
          "",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ];
        const i = next.findIndex((v, j) => v && !prev?.[j] && !!keys[j]);
        if (i >= 0) ref.current(keys[i], i === 0 ? contact : undefined);
        else if (d && d !== stick) ref.current(d);
      }
      prev = next;
      stick = d;
    }
    poll();
    window.addEventListener("keydown", key);
    return () => {
      unsub?.();
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const detail: Record<string, string> = {
    "Auto sign-in": !s.canRemember
      ? "Windows only"
      : !s.remember
        ? "Off"
        : s.saved
          ? "On · Saved"
          : "On · Next sign-in",
    "Sign in": s.signedIn ? "Connected" : "Vortex account",
    "Text size": Math.round(100 * s.zoom) + "% · Couch screens",
    "Map input":
      s.mode === "native" ? "Vortex controller" : "WASD + Space fallback",
    Fullscreen: s.fullscreen ? "On" : "Off",
  };
  return (
    <main
      className={s.playing ? "desk" : ""}
      style={{ "--size": String(s.zoom) } as React.CSSProperties}
    >
      <header>
        <b>
          <Orbit />
          VORTEX <em>COUCH</em>
        </b>
        <span className="status">
          {!s.playing && (
            <button
              onClick={() =>
                s.signedIn ? change(systemTab) : api?.send("open", "Sign in")
              }
            >
              <User />
              {s.signedIn ? "Connected" : "Sign in"}
            </button>
          )}
          <Gamepad2 />
          {pad ? "Controller connected" : "Keyboard"}
          <i />{" "}
          <button onClick={() => H(true)}>
            <Settings2 /> Controls
          </button>
        </span>
      </header>
      {s.playing ? (
        s.view === "couch" && s.surface ? (
          <Desk
            key={
              s.surface.rev.split("-").slice(0, -1).join("-") + s.surface.kind
            }
            surface={s.surface}
            activeInput={activeInput}
            contactMarker={contactMarker}
            menu={() => api?.send("home")}
            pad={pad}
            perform={(a, value, contact) =>
              api?.send("perform", {
                id: a.id,
                rev: s.surface!.rev,
                value,
                contact,
              })
            }
          />
        ) : (
          <div className="waiting">
            <Orbit />
            <h2>{s.loading ? "Connecting to Vortex…" : "Vortex Couch"}</h2>
            <button onClick={() => api?.send("home")}>Esc · Menu</button>
          </div>
        )
      ) : (
        <>
          <nav>
            <kbd>{pad ? "L1" : "Q"}</kbd>
            {groups.map((name, i) => (
              <button
                aria-current={i === group}
                key={name}
                onClick={() => change(i)}
              >
                {name}
              </button>
            ))}
            <kbd>{pad ? "R1" : "E"}</kbd>
          </nav>
          <section className={home ? "home" : system ? "grid system" : "grid"}>
            {list.map(([name, Icon, desc], n) => {
              const hero = home && n === 0;
              return (
                <button
                  key={name}
                  aria-label={hero ? "Explore world map" : undefined}
                  className={
                    (hero ? "hero " : "card ") + (idx === n ? "selected" : "")
                  }
                  onMouseMove={() => I(n)}
                  onClick={() => choose(n)}
                >
                  {hero ? (
                    <>
                      <Landscape />
                      <div className="caption">
                        <small>
                          <Compass /> {"WORLD MAP"}
                        </small>
                        <h1>{"EXPLORE"}</h1>
                        <strong>
                          <Play fill="currentColor" />
                          {"Enter world"}
                        </strong>
                      </div>
                    </>
                  ) : (
                    <>
                      <Icon />
                      <div>
                        <h2>{name}</h2>
                        <p>{detail[name] || desc}</p>
                      </div>
                      <ArrowUpRight />
                    </>
                  )}
                </button>
              );
            })}
          </section>
          <footer>
            <button
              onClick={() =>
                s.hasPage ? api?.send("resume") : api?.send("open", "Sign in")
              }
            >
              {s.error ||
                notice ||
                (s.hasPage
                  ? pad
                    ? "□   Resume last screen"
                    : "R   Resume last screen"
                  : "System → Sign in to connect your account")}
            </button>
            <div className={pad ? "" : "keys"}>
              <kbd>{pad ? "✕" : "Enter"}</kbd>Select{" "}
              <kbd>{pad ? "○" : "Esc"}</kbd>Back <kbd>{pad ? "△" : "H"}</kbd>
              Controls
            </div>
          </footer>
        </>
      )}
      {confirm && (
        <aside>
          <article>
            <small>ACCOUNT</small>
            <h2>Sign out on this PC?</h2>
            <p>
              This closes the current screen, clears the local Vortex session
              and removes the saved sign-in. Other devices keep their sessions.
            </p>
            <div className="vc-editor-bottom">
              <button
                onClick={() => {
                  api?.send("signout");
                  confirmExit(false);
                }}
              >
                Enter · Sign out
              </button>
              <button onClick={() => confirmExit(false)}>Esc · Cancel</button>
            </div>
          </article>
        </aside>
      )}
      {s.signingOut && (
        <aside>
          <article>
            <h2>Signing out…</h2>
          </article>
        </aside>
      )}
      {help && (
        <aside>
          <article>
            <small>VORTEX COUCH</small>
            <h2>Controls</h2>
            <p>
              Use the arrows or D-pad to move. Enter or ✕ selects. Tab and Shift
              + Tab or R2 and L2 cycle through every action.
            </p>
            <p>
              Q / E or L1 / R1 switch tabs or scroll text. Choose a team member
              or move, then confirm Continue or Attack separately.
            </p>
            <p>
              Open Explore for map panels and settings. M or R3 toggles local
              Pokémon. Scroll with PgUp / PgDn or L1 / R1. Move with arrows or
              WASD and interact with Space.
            </p>
            <p>
              Esc / F1 or Options opens the menu. R / □ resumes from there or
              refreshes controls on a page. F11 toggles fullscreen.
            </p>
            <button onClick={() => H(false)}>Close guide</button>
          </article>
        </aside>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
