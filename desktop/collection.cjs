// Included in the isolated preload. Never reorder actions or replace targets.
function collectionView(
  page,
  targets,
  headings,
  root,
  mediaFor,
  { caption, after, linesOf, skip },
) {
  if (page.kind !== "page" || !/^\/your-pokemon\/?$/i.test(location.pathname))
    return;

  const { actions, lines } = page;
  const element = (a) => targets.get(a.id).el;
  const selects = actions.filter((a) => a.type === "select");
  const prompts = /^order\s*:\s*filter\s*:$/i;
  // Keep search and filter controls usable even with zero hits.
  for (const a of actions) {
    if (
      a.type === "select" &&
      a.label === "Select" &&
      selects.length === 2 &&
      lines.some((line) => prompts.test(line))
    )
      a.label = a === selects[0] ? "Order" : "Filter";
  }

  const management =
    /^(?:evolve pok[eé]mon|change pok[eé]mon['’]s attacks|edit pok[eé]mon|put pok[eé]mon up for trade|sell pok[eé]mon|release pok[eé]mon)$/i;
  const groups = new Map();
  for (const a of actions) {
    if (a.type !== "button" || !management.test(a.label)) continue;
    const el = element(a);
    const heading = headings.findLast((h) => h.contains(el) || after(el, h));
    if (
      !heading?.matches("h3,h4") ||
      !a.detail ||
      caption(heading) !== a.detail
    )
      return;
    if (!groups.has(heading)) groups.set(heading, []);
    const group = groups.get(heading);
    if (group.some((b) => b.label === a.label)) return;
    group.push(a);
  }
  if (!groups.size) return;

  // Species names can repeat. Require an independent container with its
  // own name, level and controls before assigning any member or hiding faces.
  const level = (line) => /^level\s*:?\s*\d/i.test(line);
  if (lines.filter(level).length !== groups.size) return;
  function readCard(heading, group) {
    const name = group[0].detail;
    for (
      let card = heading.parentElement;
      card && card !== root;
      card = card.parentElement
    ) {
      if (!group.every((a) => card.contains(element(a)))) continue;
      const faces = actions.filter(
        (a) => card.contains(element(a)) && !group.includes(a),
      );
      if (faces.some((a) => a.type !== "button" || a.label !== name)) return;
      if (!faces.length) continue;
      const stats = linesOf(card, skip).filter((line) => line !== name);
      const levels = stats.filter(level);
      if (levels.length > 1) return;
      if (levels.length === 1) return { card, name, stats, faces, group };
    }
  }
  const cards = [];
  for (const [heading, group] of groups) {
    const entry = readCard(heading, group);
    if (!entry) return;
    cards.push(entry);
  }
  const names = new Set(cards.map((c) => c.name));
  const mapped = new Set(cards.flatMap((c) => c.faces));
  if (actions.some((a) => names.has(a.label) && !mapped.has(a))) return;

  page.roster = cards.map(({ card, name, stats, faces, group }, i) => {
    for (const a of group) a.member = i;
    const links = new Set();
    for (const a of faces) {
      a.member = i;
      const link = element(a).closest("a[href]");
      if (
        link &&
        link.origin === location.origin &&
        (link.pathname !== location.pathname ||
          link.search !== location.search) &&
        !links.has(link.href)
      ) {
        if (!a.disabled) links.add(link.href);
        a.teamRole = "link";
      } else a.teamRole = "face";
    }
    const media = faces.find((a) => a.media)?.media || mediaFor(card);
    return { name, stats, media };
  });
  for (const a of actions) if (a.member === undefined) a.teamRole = "nav";
  const omitCards = new Set([...skip, ...cards.map(({ card }) => card)]);
  page.teamNotes = linesOf(root, omitCards).filter(
    (line) => !prompts.test(line) && !/rotate arrows/i.test(line),
  );
  page.collection = true;
}
