// Presentation only. IDs, order and the DOM targets behind them stay intact.
function pageLayout(page, targets, headings, { caption, after }) {
  const path = location.pathname.replace(/\/$/, "").toLowerCase();
  const { actions } = page;
  const duplicates = new Map();
  const filters = actions.filter((a) => a.type === "select");
  const opponents = {
    "/gyms": "Gym leaders",
    "/leagues": "League opponents",
    "/special-battles": "Opponents",
  }[path];
  const sectionBefore = (el) =>
    headings.findLast((h) => h.contains(el) || after(el, h));
  for (const a of actions) {
    const el = targets.get(a.id).el;
    if (
      el.matches("a[href]") &&
      ![
        "https://www.pokemon-vortex.com",
        "https://pokemon-vortex.com",
      ].includes(el.origin) &&
      /^(https?:|mailto:)$/i.test(el.protocol)
    ) {
      a.disabled = true;
      a.unavailable = "External link";
    }
    if (
      path === "/your-pokemon" &&
      /^(?:put pok.mon up for trade|sell pok.mon|release pok.mon)$/i.test(
        a.label,
      )
    ) {
      a.warning = true;
      if (!page.collection || a.member == null) {
        a.disabled = true;
        a.unavailable = "Cannot verify which Pokémon";
        delete a.detail;
        delete a.context;
      }
    }
    if (page.roster || a.group === "Moves") continue;
    if (/^ID:\s*switch-/i.test(a.detail)) delete a.detail;
    if (a.type === "button" && a.context) delete a.detail;
    if (path === "/pokedex") {
      delete a.detail;
      delete a.context;
    } else if (path === "/battle-search") {
      const heading = caption(sectionBefore(el));
      if (el.closest("tr") && (a.context || a.column)) {
        a.section = "Training accounts";
      } else {
        const form = el.closest("form");
        const prompt =
          caption(form?.querySelector("h2,h3,h4,legend")) || heading;
        const random =
          /random/i.test(prompt) ||
          (!/search/i.test(prompt) && /random/i.test(a.detail));
        const mode = random ? "Random" : /search/i.test(prompt) ? "Search" : "";
        if (mode) {
          a.section = mode === "Random" ? "Random opponent" : "Find a trainer";
          a.context = mode;
          if (a.type === "button") delete a.detail;
        }
        if (a.type === "text" && a.label === "Text") a.label = "Search term";
        if (a.type === "select" && a.label === "Select")
          a.label = /pok.mon team/i.test(a.detail)
            ? "Team size"
            : random
              ? "Opponent pool"
              : "Search by";
      }
    } else if (
      path === "/saved-teams" &&
      /^(save|load|delete|rename|use) team/i.test(a.label)
    ) {
      a.context ||= a.detail;
      delete a.detail;
      a.section = "Team slots";
    } else if (path === "/change-team") {
      if (/^(view team|change team|saved teams)$/i.test(a.label))
        a.section = "Team pages";
      else if (a.type === "choice" || /current team/i.test(a.detail))
        a.section = "Current team";
      else if (/^switch/i.test(a.label)) a.section = "Switch Pokémon";
      else if (/search/i.test(a.label) || a.type === "select")
        a.section = "Find a Pokémon";
      if (
        a.label === "Select" &&
        filters.length === 2 &&
        page.lines.some((l) => /filter\s*:.*order\s*:/i.test(l))
      )
        a.label = a === filters[0] ? "Filter" : "Order by";
      if (a.label === "Search" || /^switch$/i.test(a.label)) delete a.detail;
    } else if (path === "/inventory") {
      a.section = a.column ? a.context || "Items" : "Inventory categories";
    } else if (path === "/pokemart") {
      a.section = a.unitPrice
        ? "Choose quantities"
        : /purchase|checkout/i.test(a.label)
          ? "Cart"
          : "Departments";
    } else if (opponents) {
      const isGroup =
        /^(?:team )?(indigo|orange|johto|hoenn|sinnoh|unova|kalos|alola|galar|paldea|vortex|kanto|hisui|rocket|aqua|magma|galactic|plasma|flare|skull|yell|star)$/i.test(
          a.label,
        );
      a.section = isGroup
        ? path === "/special-battles"
          ? "Teams"
          : "Regions"
        : opponents;
      if (isGroup) delete a.detail;
    } else if (path === "/season-battle-tower") {
      a.section = /leaderboard/i.test(a.label)
        ? "Rankings"
        : /^battle/i.test(a.label)
          ? "Challenge"
          : "Team";
    } else if (path === "/fossil-lab" && /auction|restore/i.test(a.label)) {
      a.section = "Fossils";
    } else if (path === "/trade" && /offer/i.test(a.label)) {
      a.section = "Trade offers";
    }
    if (a.type === "button" && a.detail && /^(pv\+|subscribers)/i.test(a.label))
      delete a.detail;
    // Identical actions can have different handlers. Preserve both and
    // distinguish them by display order without inventing a purpose.
    const key = JSON.stringify([
      a.section,
      a.label,
      a.context,
      a.detail,
      a.type,
    ]);
    if (!duplicates.has(key)) duplicates.set(key, []);
    duplicates.get(key).push(a);
  }
  for (const group of duplicates.values()) {
    if (group.length < 2) continue;
    for (const [i, a] of group.entries())
      a.context = [a.context, "Option " + (i + 1)].filter(Boolean).join(" · ");
  }
}
