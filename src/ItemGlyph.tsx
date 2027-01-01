// Local category illustrations. The adjacent site label remains the accessible name.
const ink = "#101934";
const outline = { stroke: ink, strokeWidth: 2.5 };
const cross = <path d="M21 21h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="white" />;

const glyphs = {
  vial: (
    <>
      <path
        {...outline}
        fill="#dafbff"
        d="M18 10h12v6l6 6v16l-5 5H17l-5-5V22l6-6z"
      />
      <path fill="#5497e4" d="M14 24h20v13l-4 4H18l-4-4z" />
      <path fill="#26cfca" d="M14 24h16v12l-2 2H16l-2-2z" />
      <path {...outline} fill="#ffc967" d="M15 5h18v7H15z" />
      <path fill="#fff7bc" d="M17 7h7v3h-7z" />
      {cross}
    </>
  ),
  restorative: (
    <>
      <path
        {...outline}
        fill="#c3eaff"
        d="M16 10h16v5l9 8v15l-5 5H12l-5-5V23l9-8z"
      />
      <path fill="#ab4585" d="M10 23h28v14l-3 3H13l-3-3z" />
      <path fill="#ff7087" d="M10 23h24v10l-4 4H10z" />
      <path {...outline} fill="#7966ce" d="M13 4h22v8H13z" />
      <path fill="#d8baff" d="M15 6h13v4H15z" />
      <path fill="white" d="M18 14h5v3h-5l-5 5h-3z" />
      {cross}
    </>
  ),
  ball: (
    <g transform="rotate(-18 24 24)">
      <circle {...outline} cx="24" cy="24" r="18" fill="#e8e6e2" />
      <path
        {...outline}
        fill="currentColor"
        d="M6 24a18 18 0 0 1 36 0q-18 8-36 0Z"
      />
      <path fill="white" opacity=".72" d="M13 18q3-7 12-7l-4 4-5 3Z" />
      <circle {...outline} cx="24" cy="27" r="5" fill="#e8e6e2" />
    </g>
  ),
  gem: (
    <>
      <path {...outline} fill="currentColor" d="M4 18 14 7h20l10 11-20 25z" />
      <path fill="#fff" opacity=".55" d="M6 18 15 8h9l-8 10zM24 8l8 10H16z" />
      <path
        fill={ink}
        opacity=".32"
        d="M6 18h10l8 23zm18 23 8-23h10zM24 8h9l-1 10z"
      />
      <path fill="#fff" d="m15 10 3 1-5 6H9z" />
    </>
  ),
  fossil: (
    <>
      <path
        {...outline}
        fill="#b17754"
        d="m4 23 7-13 14-6 13 5 6 13-2 14-14 8-17-5z"
      />
      <path fill="#ecb979" d="m6 22 6-11 13-5 12 5 3 12-8 12-12 4-8-3z" />
      <path
        stroke="#804451"
        strokeWidth="5"
        fill="none"
        d="m34 30 2-11-7-7-10 1-7 9 4 10 9 2 5-7-3-7-6 1-1 5h4"
      />
      <path fill="#ffecbc" d="m10 18 4-6 7-3v3l-5 2-3 4z" />
    </>
  ),
  fruit: (
    <>
      <path
        {...outline}
        fill="#c34275"
        d="m8 24 8-8 9 2 9-2 7 9-3 12-8 7-6-2-6 2-9-8z"
      />
      <path fill="#ff7772" d="m10 25 7-7 8 2 7-2 2 11-7 9H16l-5-4z" />
      <path
        {...outline}
        fill="#81db71"
        d="M24 19 11 16 6 5l13 1 6 8 7-8h9l-5 9z"
      />
      <path fill="#ffeacb" d="M14 25h5v5h-5z" />
    </>
  ),
  charm: (
    <>
      <path
        {...outline}
        fill="#ffad43"
        d="m24 3 6 13 14 2-10 11 2 14-12-7-13 7 3-14L4 18l14-2z"
      />
      <path fill="#ffe65d" d="m24 6 5 12 12 1-12 7-5 8-5-8-12-7 12-1z" />
      <path fill="#fff9c7" d="m24 8 1 12-13 1 8-2z" />
    </>
  ),
  medicine: (
    <g transform="rotate(40 24 24)">
      <rect
        {...outline}
        x="13"
        y="3"
        width="22"
        height="42"
        rx="11"
        fill="#cfedff"
      />
      <path fill="#ff8062" d="M15 24V14a9 9 0 0 1 18 0v10z" />
      <path fill="none" stroke={ink} strokeWidth="2" d="M14 24h20" />
      <path
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        d="M19 19v-5l3-4m-3 18v7"
      />
    </g>
  ),
  ticket: (
    <g transform="rotate(-22 24 24)">
      <path
        {...outline}
        fill="#ffbe4f"
        d="M4 11h40v9l-4 2v4l4 2v9H4v-9l4-2v-4l-4-2z"
      />
      <path fill="#fff3b1" d="M8 14h20v4H8zM12 22h12v4H12zM8 30h18v4H8z" />
      <path fill="#a95749" d="M31 13h3v5h-3zm0 9h3v5h-3zm0 9h3v5h-3z" />
    </g>
  ),
  pack: (
    <>
      <path {...outline} fill="#79dbef" d="M15 12V8l4-4h10l4 4v4h-5V9h-8v3z" />
      <path
        {...outline}
        fill="#548ace"
        d="M7 19 15 11h18l8 8v19l-5 5H12l-5-5z"
      />
      <path fill="#7fe1f3" d="m9 19 7-6h16l5 4v6H9z" />
      <path {...outline} fill="#ffb250" d="M13 27h22v11H13z" />
      <path fill="#ffed9c" d="M15 29h18v3H15z" />
      <path fill={ink} d="M20 20h8v4h-8z" />
    </>
  ),
};

// Match whole item names so commands, headings and moves such as Shadow Ball
// keep their normal presentation. Quantities affect only this lookup.
const categories: [RegExp, keyof typeof glyphs][] = [
  [/^potion$/, "vial"],
  [/^(?:(?:super|hyper|max) potion|full restore)$/, "restorative"],
  [
    /^(?:poke|great|ultra|master|safari|net|dive|nest|repeat|timer|luxury|premier|dusk|heal|quick|cherish|fast|level|lure|heavy|love|friend|moon|sport|dream|beast) ?ball$/,
    "ball",
  ],
  [
    /^(?:(?:fire|water|thunder|leaf|ice|sun|moon|shiny|dusk|dawn|oval|mega) )?stone$|^everstone$|^(?:(?:fire|water|ice|grass|electric|fairy|steel|dark|ghost|rock|ground|psychic|fighting|dragon|bug|normal|poison|flying) )?gem$/,
    "gem",
  ],
  [
    /^(?:(?:helix|dome|root|claw|skull|armor|armour|cover|plume|jaw|sail) )?fossil$|^old amber$/,
    "fossil",
  ],
  [
    /^(?:(?:oran|sitrus|pecha|chesto|cheri|aspear|leppa|persim|lum|figy|razz|nanab|pinap|pomeg|kelpsy|qualot|hondew|grepa|tamato) )?berry$|^(?:fruit|leaf|power herb|revival herb)$/,
    "fruit",
  ],
  [
    /^(?:rare candy|exp\.? candy(?: (?:xs|s|m|l|xl))?|star piece|stardust|star charm|shiny charm|oval charm|amulet coin)$/,
    "charm",
  ],
  [
    /^(?:medicine|antidote|burn heal|ice heal|paraly[sz]e? heal|awakening|full heal|(?:max )?(?:revive|ether|elixir)|pp up|pp max|hp up|protein|iron|carbos|calcium|zinc)$/,
    "medicine",
  ],
  [
    /^(?:(?:eon|event|mystic|aurora|golden|raffle|lottery|s\.?s\.?) )?ticket$/,
    "ticket",
  ],
];

function identify(label: string) {
  const name = label
    .trim()
    .toLowerCase()
    .replace(/é/g, "e")
    .replace(/\s+/g, " ")
    .replace(/ ?(?:[×x] ?[\d,]+|\([\d,]+\))$/, "");
  return {
    name,
    kind: categories.find(([pattern]) => pattern.test(name))?.[1],
  };
}

export function isItem(label: string): boolean {
  return identify(label).kind !== undefined;
}

export function ItemGlyph({ label }: { label: string }) {
  const { name, kind } = identify(label);
  const tint = /^(poke|fire)/.test(name)
    ? "#ff856b"
    : /^(ultra|sun|thunder)/.test(name)
      ? "#ffda52"
      : /^(master|dusk|moon)/.test(name)
        ? "#c7a5ff"
        : /^leaf/.test(name)
          ? "#80e585"
          : "#59cffa";
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 48 48"
      strokeLinejoin="round"
      style={{ width: "100%", height: "100%", color: tint }}
    >
      {glyphs[kind ?? "pack"]}
    </svg>
  );
}
