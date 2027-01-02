// Isolated remote preload. DOM references stay here, including inline images.
// Keep this block self-contained for concatenation into the sandboxed preload.
(() => {
  const { ipcRenderer: ipc } = require("electron");
  if (
    window !== window.top ||
    !["https://www.pokemon-vortex.com", "https://pokemon-vortex.com"].includes(
      location.origin,
    )
  )
    return;

  const omit =
    "#navbar-container,#sidebar,nav,script,style,noscript,template,iframe,object,canvas,[hidden],[aria-hidden=true],[contenteditable]";
  const controls =
    "a[href],button,input,textarea,select,[role=button],[onclick]";
  const secret =
    /password|passcode|credential|token|secret|csrf|otp|one-time-code|username|login|e-?mail|captcha|authenticat|credit.card|cc-/i;
  const loading = /^(?:loading|please wait)\b/i;
  const map = () => /^\/map\/live\/?$/i.test(location.pathname);
  const visible = (el) =>
    !!el &&
    !el.closest(omit) &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const clean = (s, n = 240) =>
    (s || "")
      .replace(/(?:\w+:\/\/|www\.|(?:^|\s)\/\/?[a-z]\S*\?)\S+/gi, "[link]")
      .replace(/[\u202a-\u202e\u2066-\u2069]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, n);

  // innerText on hidden subtrees falls back to textContent. Walk rendered text
  // nodes only, skipping editable fields (including textarea default contents).
  function linesOf(root, skip = new Set(), limit = 250) {
    const lines = [];
    let row = "";
    function flush() {
      const line = clean(row, 500);
      if (line && lines.length < limit) lines.push(line);
      row = "";
    }
    function walk(el) {
      if (
        skip.has(el) ||
        el.matches("input,textarea,select,option,datalist") ||
        !visible(el)
      )
        return;
      const block = el.matches(
        "br,p,div,li,h1,h2,h3,h4,h5,section,article,form,table,tr,hr,dt,dd",
      );
      if (block) flush();
      for (const node of el.childNodes) {
        if (lines.length >= limit) break;
        if (node.nodeType === Node.TEXT_NODE && row.length < 600)
          row += " " + node.nodeValue.slice(0, 600);
        else if (node instanceof HTMLElement) walk(node);
      }
      if (block) flush();
    }
    if (root) walk(root);
    flush();
    return lines;
  }
  const caption = (el) => clean(linesOf(el, new Set(), 8).join(" "));
  // Pokémart puts the item, bag count, price and quantity in separate cells.
  // Read only this select's row, since category switches can reorder the items.
  function shopItem(select) {
    if (!/^\/pokemart\/?$/i.test(location.pathname)) return;
    const row = select.closest("tr");
    const table = row?.closest("table");
    if (!table || !table.id.startsWith("items-content-")) return;
    const cells = [...row.cells].filter(visible);
    if (!cells.at(-1)?.contains(select) || cells.length < 4) return;
    const labels = cells.slice(0, -3).map(caption);
    const nameIndex = labels.findIndex((text) => /\p{L}/u.test(text));
    const name = labels[nameIndex];
    if (!name || secret.test(name)) return;
    const price = caption(cells.at(-2));
    const stock = caption(cells.at(-3));
    return {
      // Exclude help, stock and currency icons after the product name.
      itemCells: cells.slice(0, nameIndex + 1),
      label: name,
      inBag: /^[\d,]+$/.test(stock) ? stock : undefined,
      unitPrice: /^\$\s*[\d,]+$/.test(price)
        ? price.replace(/\s/g, "")
        : undefined,
    };
  }
  function accessibleName(el) {
    const image = [...el.querySelectorAll("img[alt],img[title]")].find(visible);
    return clean(
      el.getAttribute("aria-label") ||
        caption(el) ||
        el.title ||
        el.alt ||
        image?.title ||
        image?.alt ||
        el.placeholder,
    );
  }
  const selected =
    ".selected,.active,.chosen,.selected-pokemon,.selectedPokemon,.pokemon-selected,[aria-checked=true],[aria-selected=true],[aria-pressed=true]";
  const disabled = (el) =>
    el.matches(":disabled") ||
    !!el.closest("[inert],[aria-disabled=true],.disabled");
  const after = (a, b) =>
    Boolean(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
  const hasStats = (text) => /\b(?:level|lvl|hp)\b[.:\s]*\d/i.test(text);

  // Accept only type labels from a move's own visible markup. No image
  // paths, CSS URLs or arbitrary attributes leave the site view.
  function moveHint(el) {
    const type =
      /^(?:type[-_ :]+)?(normal|fighting|flying|poison|ground|rock|bug|ghost|steel|fire|water|grass|electric|psychic|ice|dragon|dark|fairy)(?:[-_ ]type)?$/i;
    for (const node of [
      el,
      ...el.querySelectorAll(
        "[data-type],img,[title],[aria-label],[class*=type]",
      ),
    ]) {
      if (!visible(node)) continue;
      for (const value of [
        node.dataset.type,
        node.title,
        node.alt,
        node.getAttribute("aria-label"),
        ...node.classList,
      ]) {
        const match = typeof value === "string" && type.exec(value.trim());
        if (match) return match[1].toLowerCase();
      }
    }
  }

  // Both faces can repeat a name. A heading with management controls
  // marks a new member even when two members have the same name.
  function teamView(page, targets, headings, root, mediaFor) {
    if (!/^\/team\/?$/i.test(location.pathname)) return;
    const members = [];
    const { actions, lines } = page;
    const element = (a) => targets.get(a.id).el;
    for (const a of actions) {
      if (
        a.type !== "button" ||
        !/^(evolve\b|change .*attacks$|edit pok.mon)/i.test(a.label)
      )
        continue;
      const heading = headings.findLast(
        (h) =>
          h.matches("h3,h4") &&
          after(element(a), h) &&
          !/^attacks:?$/i.test(caption(h)),
      );
      if (!heading || !caption(heading)) return;
      if (heading !== members.at(-1)?.heading)
        members.push({ heading, name: caption(heading), first: element(a) });
    }
    if (!members.length) return;
    const starts = lines.flatMap((line, i) =>
      /^level\s*:?\s*\d/i.test(line) ? [i] : [],
    );
    // Fall back to the generic reader when the site layout is ambiguous.
    if (starts.length !== members.length) return;
    const roster = members.map(({ name, heading, first }, i) => {
      const stats = lines.slice(starts[i], starts[i + 1]);
      let card = heading.parentElement;
      while (card && card !== root && !card.contains(first))
        card = card.parentElement;
      const own = (el) =>
        el &&
        el !== root &&
        !members.some((m, j) => j !== i && el.contains(m.first));
      while (own(card?.parentElement) && !/\blevel\b/i.test(caption(card)))
        card = card.parentElement;
      if (own(card)) members[i].card = card;
      const media =
        actions.find(
          (a) =>
            a.media &&
            a.label === name &&
            (heading.contains(element(a)) ||
              (own(card) && card.contains(element(a)))),
        )?.media || mediaFor(heading, own(card) ? card : null);
      const attackIndex = stats.findIndex((l) => /^attacks:?$/i.test(l));
      const rows =
        own(card) && attackIndex >= 0
          ? [...card.querySelectorAll("li,tr,p,div,span")].filter(visible)
          : [];
      const moveHints =
        attackIndex < 0
          ? []
          : stats.slice(attackIndex + 1).map((move) => {
              const row = rows.find((el) => clean(el.textContent) === move);
              return row ? moveHint(row) : undefined;
            });
      return { name, stats, media, moveHints };
    });
    const nameLinks = new Set();
    for (const a of actions) {
      const el = element(a);
      if (/^view team$/i.test(a.label)) {
        a.teamRole = "current";
        continue;
      }
      if (/^(change team|saved teams)$/i.test(a.label)) {
        a.teamRole = "nav";
        continue;
      }
      let i = members.findIndex(({ card }) => card?.contains(el));
      if (i < 0)
        i = members.findLastIndex(
          ({ heading }) => heading.contains(el) || after(el, heading),
        );
      if (i < 0) return;
      const member = roster[i];
      const slot =
        a.type === "select" &&
        [a.label, a.detail, el.options[0]?.label].some((text) =>
          /^change slot$/i.test(text),
        );
      if (
        !slot &&
        a.label !== member.name &&
        !/^(evolve\b|change .*attacks$|edit pok.mon)/i.test(a.label)
      )
        return;
      a.member = i;
      if (slot) a.label = "Change Slot";
      if (a.label === member.name) {
        member.media ??= a.media;
        // Keep genuine detail links. Rotate controls only flip the original
        // card, whose two faces are already visible in the local layout.
        const link = el.closest("a[href]");
        if (
          link &&
          link.origin === location.origin &&
          (link.pathname !== location.pathname ||
            link.search !== location.search) &&
          !nameLinks.has(i + ":" + link.href)
        ) {
          nameLinks.add(i + ":" + link.href);
          a.teamRole = "link";
        } else a.teamRole = "face";
      }
    }
    page.roster = roster;
    page.teamNotes = lines
      .slice(0, starts[0])
      .filter((line) => !/rotate arrows/i.test(line));
  }

  function snapshot() {
    if (
      !document.body ||
      [...document.querySelectorAll("input[type=password]")].some((el) =>
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      )
    )
      return null;
    const content =
      document.querySelector("#content") ||
      document.querySelector("main") ||
      document.body;
    if (
      map() &&
      !content.querySelector(
        "#battleForm,#battleTopStats,#attackSelection,h2,h3",
      )
    )
      return null;
    const ajax = content.querySelector("#ajax");
    const titles = [...content.querySelectorAll("h1,h2,h3")].filter(visible);
    const team = titles.find((h) =>
      /select (?:a |your )?pok.mon to battle/i.test(caption(h)),
    );
    const attack = titles.find((h) => /select an? attack/i.test(caption(h)));
    const result = titles.find((h) =>
      /\b(?:won|lost|fled|escaped from) (?:the |this )?battle\b|battle (?:over|won|lost)/i.test(
        caption(h),
      ),
    );
    const top = content.querySelector("#battleTopStats"),
      bottom = content.querySelector("#battleBottomStats");
    const battleForm = content.querySelector("#battleForm");
    const selecting = content.querySelector("#attackSelection");
    const turn =
      visible(top) ||
      visible(bottom) ||
      visible(battleForm) ||
      (visible(ajax) &&
        /battle/i.test(location.pathname) &&
        !/^\/(?:battle-search|special-battles|season-battle-tower)\/?$/i.test(
          location.pathname,
        ));
    const kind = result
      ? "result"
      : team
        ? "team"
        : attack || visible(selecting)
          ? "attack"
          : turn
            ? "turn"
            : "page";
    if (map() && kind === "page") return null;
    // Outside clocks and counters must not invalidate an unrelated battle command.
    const useAjax =
      kind !== "page" &&
      visible(ajax) &&
      (ajax.contains(result || team || attack || selecting || top) ||
        (kind === "turn" && ajax.querySelector(controls)));
    const root = useAjax ? ajax : content;
    const headings = [...root.querySelectorAll("h1,h2,h3,h4")].filter(visible);
    const heading =
      result ||
      team ||
      attack ||
      headings.find((h) => !h.closest("#battleTopStats,#battleBottomStats"));
    const skip = new Set([heading, top, bottom]);
    if (kind === "attack")
      skip.add(headings.find((h) => /^or use an? item/i.test(caption(h))));
    const actions = [],
      targets = new Map();
    const load = document.querySelector("#mainLoad");
    const busy =
      (visible(load) && loading.test(caption(load))) ||
      !!root.closest("[aria-busy=true]");
    if (busy) skip.add(load);
    const page = {
      kind,
      title: caption(heading) || (kind === "page" ? "Vortex" : "Battle"),
      lines: [],
      actions,
      busy,
    };
    // Prefer the largest illustration in the associated control. Use intrinsic
    // sizes for ranking so positioning an image cannot change its assignment.
    const images = new Map(),
      used = new Set(),
      shopActions = new Map();
    function mediaFor(...scopes) {
      for (const scope of scopes) {
        if (!scope) continue;
        let best,
          area = 0;
        for (const img of scope.matches("img")
          ? [scope]
          : scope.querySelectorAll("img")) {
          if (
            used.has(img) ||
            !img.complete ||
            img.naturalWidth < 16 ||
            img.naturalHeight < 16 ||
            /[♂♀]|\b(?:gender|male|female)\b/i.test(
              [img.alt, img.title, img.className].join(" "),
            ) ||
            !visible(img)
          )
            continue;
          const rect = img.getBoundingClientRect();
          if (rect.width < 16 || rect.height < 16) continue;
          const size = img.naturalWidth * img.naturalHeight;
          if (size > area) {
            best = img;
            area = size;
          }
        }
        if (best) {
          const id = "m" + images.size;
          images.set(id, best);
          used.add(best);
          return id;
        }
      }
    }
    if (visible(top)) {
      page.enemy = caption(top);
      page.enemyMedia = mediaFor(
        root.querySelector(
          "#battleTopPokemon,#battleTopSprite,#battleTop,.opponent_pokemon",
        ),
        top,
      );
    }
    if (visible(bottom)) {
      page.player = caption(bottom);
      page.playerMedia = mediaFor(
        root.querySelector(
          "#battleBottomPokemon,#battleBottomSprite,#battleBottom,.player_pokemon",
        ),
        bottom,
      );
    }

    function add(el, action, options, mediaRoot = el) {
      if (!action.label || actions.length >= 400) return;
      let context = el.closest("h1,h2,h3,h4");
      if (kind === "page" && action.type === "button") {
        if (!/^\/pokedex\/?$/i.test(location.pathname))
          context ??= headings.findLast((h) => after(el, h) && !h.contains(el));
        if (context?.matches("h3,h4")) {
          const detail = caption(context);
          if (detail && detail !== action.label) action.detail = detail;
        }
      }
      if (action.group === "Moves" && action.type === "choice")
        action.moveHint = moveHint(mediaRoot);
      if (["button", "choice", "check"].includes(action.type))
        action.media = mediaFor(mediaRoot, context);
      const id = String(actions.length);
      actions.push({
        id,
        ...action,
        disabled: busy || disabled(el) || !!action.disabled,
      });
      targets.set(id, { el, options, href: el.getAttribute("href") });
      skip.add(el);
      return actions.at(-1);
    }

    const party = [];
    const inCard = (el) => party.some((card) => card.contains(el));
    // A party card can have a clickable wrapper, a name link, and a visually
    // hidden radio. Represent the card once, in the same order as the form.
    function collectTeam() {
      const rival = headings.find((h) => after(h, team) && h.matches("h2,h3"));
      const cards = root.querySelectorAll(
        'input[type=radio],label,a[href="#"],[onclick],.card,[role=button]',
      );
      for (const node of cards) {
        if (!after(node, team) || (rival && !after(rival, node))) continue;
        const label = node.labels && [...node.labels].find(visible);
        let card = label || node;
        if (!visible(card) || inCard(card)) continue;
        while (
          card &&
          card !== root &&
          !card.contains(team) &&
          !(rival && card.contains(rival)) &&
          !hasStats(caption(card))
        )
          card = card.parentElement;
        if (
          !card ||
          card === root ||
          card.contains(team) ||
          (rival && card.contains(rival)) ||
          party.some((s) => s.contains(card) || card.contains(s)) ||
          card.querySelectorAll("input[type=radio]").length > 1
        )
          continue;
        const radio =
          card.querySelector("input[type=radio]") ||
          card.closest("label")?.control;
        if (radio && !radio.matches("input[type=radio]")) continue;
        const name = [card, ...card.querySelectorAll("a,h4,strong,b")].find(
          (e) => e.matches("a,h4,strong,b") && visible(e),
        );
        const full = caption(card);
        const title = clean(
          (caption(name) || full).split(/[♂♀]|\b(?:level|lvl|hp)\b/i)[0],
        );
        const color = getComputedStyle(card).backgroundColor.match(
          /^rgb\((\d+), (\d+), (\d+)\)$/,
        );
        const redHighlight =
          color &&
          Number(color[1]) > 116 &&
          Number(color[2]) < 70 &&
          Number(color[3]) < 70;
        const chosen =
          !!radio?.checked ||
          card.matches(selected) ||
          !!card.querySelector(selected) ||
          (!radio && !!redHighlight);
        const target =
          radio ||
          (card.matches("[onclick],[role=button],label")
            ? card
            : [...card.querySelectorAll('a[href="#"]')].find(visible) || node);
        if (!title) continue;
        add(
          target,
          {
            type: "choice",
            group: "Team",
            label: title,
            detail: clean(full.replace(title, "")),
            selected: chosen,
            disabled: disabled(card),
          },
          undefined,
          card,
        );
        skip.add(card);
        party.push(card);
        if (chosen) page.player = full;
      }
      if (!actions.some((a) => a.group === "Team"))
        page.lines = [
          "No team controls detected. Use R to refresh or F1 for the menu.",
        ];
      if (rival) {
        page.enemy = caption(rival);
        let info = rival.nextElementSibling;
        if (!info && rival.parentElement !== root)
          info = rival.parentElement.nextElementSibling;
        page.enemyMedia = mediaFor(
          root.querySelector(".opponent_pokemon"),
          rival,
          visible(info) && hasStats(caption(info)) ? info : null,
        );
        if (visible(info) && hasStats(caption(info))) {
          const stats = caption(info);
          const base = page.enemy.replace(/[♂♀]\s*$/, "").trim();
          const name = stats.split(/\b(?:level|lvl|hp)\b/i)[0].trim();
          const baseName = name.replace(/[♂♀]\s*$/, "").trim();
          const common = baseName && base.endsWith(baseName);
          page.enemy = clean(
            common
              ? base.slice(0, -baseName.length) + stats
              : page.enemy + " " + stats,
          );
          skip.add(info);
          if (!info.querySelector("button,input[type=submit]"))
            party.push(info);
        }
        skip.add(rival);
      }
    }
    function collectControls() {
      let remainingOptions = 4096;
      for (const el of root.querySelectorAll(controls)) {
        if (actions.length >= 400) break;
        if (inCard(el) || el.closest("#navbar-container,#sidebar,nav,[inert]"))
          continue;
        const input = el instanceof HTMLInputElement;
        const toggle = input && ["radio", "checkbox"].includes(el.type);
        const tag = el.labels && [...el.labels].find(visible);
        if (!visible(el) && !(toggle && tag)) continue;
        if (
          el.matches("a[download]") ||
          (el.closest("a[href],button") && !el.matches("a[href],button"))
        )
          continue;
        if (
          el.matches("[onclick],[role=button]") &&
          !el.matches("a,button,input,textarea,select") &&
          el.querySelector("a[href],button,input,textarea,select")
        )
          continue;
        let action;
        if (toggle) {
          const label = accessibleName(tag || el) || accessibleName(el);
          const group =
            el.name === "attack"
              ? "Moves"
              : el.name === "item"
                ? "Items"
                : undefined;
          action = {
            type: el.type === "radio" ? "choice" : "check",
            label,
            selected: el.checked,
            group,
            disabled: !!tag && disabled(tag),
          };
        } else if (
          el.matches("select,textarea") ||
          (input && ["text", "search", "number"].includes(el.type))
        ) {
          const label = (tag && caption(tag)) || accessibleName(el);
          if (
            secret.test([el.name, el.id, el.autocomplete, label].join(" ")) ||
            el.readOnly
          )
            continue;
          if (el.matches("select")) {
            const options = [...el.options]
              .filter(
                (opt) => !opt.closest("[hidden]") && !opt.matches(":disabled"),
              )
              .slice(0, remainingOptions);
            remainingOptions -= options.length;
            const current = el.selectedOptions[0];
            const { itemCells, ...item } = shopItem(el) || {};
            const control = add(
              el,
              {
                type: "select",
                label: label || "Select",
                ...item,
                detail: options.includes(current) ? clean(current.label) : "",
                options: options.map((opt) => clean(opt.label)),
                disabled: !options.length,
              },
              options,
            );
            if (itemCells)
              shopActions.set(el.closest("tr"), { control, itemCells });
            if (tag) skip.add(tag);
            continue;
          }
          action = {
            type: "text",
            label: label || (el.type === "search" ? "Search" : "Text"),
          };
        } else {
          if (
            input &&
            !["button", "submit", "reset", "image"].includes(el.type)
          )
            continue;
          let label =
            input && el.type !== "image"
              ? clean(el.value || (el.type === "submit" ? "Submit" : ""))
              : accessibleName(el);
          if (kind === "page" && /[\uE000-\uF8FF]/.test(label)) {
            const plain = label.replace(/[\uE000-\uF8FF]/g, "").trim();
            label =
              plain ||
              clean(el.title) ||
              (label.includes("\uf002") ? "Search" : "Action");
          }
          let group;
          if (kind === "attack") {
            if (el.closest("#itemView") || /\buse (?:an? )?item/i.test(label))
              group = "Items";
            else if (el.closest("#attackSelection") || /^attack\b/i.test(label))
              group = "Moves";
          }
          action = { type: "button", label, group };
        }
        add(el, action, undefined, toggle ? tag || el : el);
        if (tag) skip.add(tag);
      }
    }
    if (kind === "team") collectTeam();
    collectControls();
    if (kind === "attack") {
      const moves = actions.filter(
        (a) => a.group === "Moves" && a.type === "choice",
      );
      const selectedMove = moves.find((a) => a.selected && !a.disabled);
      for (const a of actions) {
        if (!moves.length || a.type !== "button" || !/^attack\b/i.test(a.label))
          continue;
        if (!selectedMove) a.disabled = true;
      }
    }
    page.lines.push(...linesOf(root, skip));
    if (kind !== "page") {
      const alert = [
        ...content.querySelectorAll(
          "[role=alert],.error,.alert-danger,.error-message,.validation-error",
        ),
      ].find((e) => visible(e) && caption(e));
      if (alert) {
        page.alert = caption(alert);
        if (!page.lines.includes(page.alert)) page.lines.unshift(page.alert);
      }
    }
    if (kind === "page" && /^evolve your /i.test(page.title))
      evolutionView(page, targets, root, {
        visible,
        mediaFor,
        moveHint,
        caption,
        linesOf,
        secret,
        add,
        disabled,
      });
    if (kind === "page" && !page.evolution) {
      teamView(page, targets, headings, root, mediaFor);
      collectionView(page, targets, headings, root, mediaFor, {
        caption,
        after,
        linesOf,
        skip,
      });
      // Change Attacks lists equipped moves with adjacent slot selectors,
      // followed by moves for sale. Keep the association visible in both.
      const offer = (a) =>
        a.type === "button" &&
        /\bPower\s*:.*\bPrice\s*:.*\bAccuracy\s*:/i.test(a.label);
      if (!page.roster && actions.some(offer)) {
        for (const [i, a] of actions.entries()) {
          if (a.type !== "button") continue;
          const slot = actions[i + 1];
          const equipped =
            slot &&
            ["button", "select"].includes(slot.type) &&
            [slot.label, slot.detail].some((l) => /^change slot$/i.test(l));
          if (!equipped && !offer(a)) continue;
          a.group = "Moves";
          a.moveHint = moveHint(targets.get(a.id).el);
          if (equipped) slot.label = "Change slot · " + a.label;
        }
      }
      // Read-only list/table entries may have an illustration with no button.
      // Associate a visible image with its own text or accessibility label.
      const lineMedia = {};
      for (const img of root.querySelectorAll("img")) {
        if (
          used.has(img) ||
          !img.complete ||
          !visible(img) ||
          img.closest(controls)
        )
          continue;
        const productRow = img.closest("tr");
        const item = shopActions.get(productRow);
        if (item && !item.itemCells.some((cell) => cell.contains(img)))
          continue;
        const row = item ? productRow : img.closest("tr,li,p,figure,.card");
        const name = clean(img.alt || img.title);
        // The notes omit buttons. Match inventory rows against the same
        // rendered text even when multiple market links share the row.
        const text =
          row && root.contains(row)
            ? productRow && /^\/inventory\/?$/i.test(location.pathname)
              ? clean(linesOf(row, skip, 8).join(" "))
              : caption(row)
            : "";
        const index = page.lines.findIndex(
          (line, i) =>
            !lineMedia[i] && (line === text || (name && line === name)),
        );
        if (
          index < 0 &&
          (!name ||
            name.includes("[link]") ||
            page.lines.length >= 250 ||
            page.lines.includes(name))
        )
          continue;
        const key = mediaFor(img);
        if (!key) continue;
        const target = index < 0 ? page.lines.push(name) - 1 : index;
        lineMedia[target] = key;
        // Each slot needs its own visibility acknowledgement. Both IDs refer
        // to the same loaded image, bound by row rather than name or order.
        const control = item?.control;
        if (control && !control.media) {
          control.media = "m" + images.size;
          images.set(control.media, img);
          if (page.lines[target] === text)
            (page.lineItems ??= {})[target] = Number(control.id);
        }
      }
      if (Object.keys(lineMedia).length) page.lineMedia = lineMedia;
      pageContext(page, targets, root, {
        images,
        visible,
        caption,
        clean,
        linesOf,
        controls,
        secret,
      });
      pageLayout(page, targets, headings, { caption, after });
    }
    return {
      page,
      targets,
      images,
      signature: JSON.stringify([location.pathname, page]),
    };
  }

  // Compare both rendered content and object identity. A replaced button that
  // happens to have the old label must never inherit a pending confirmation.
  const documentId = crypto.randomUUID();
  let serial = 0,
    current = null,
    timer;
  function refresh(force = false) {
    clearTimeout(timer);
    timer = undefined;
    const next = snapshot();
    if (!next) {
      current = null;
      return;
    }
    const sameArtwork =
      current &&
      current.images.size === next.images.size &&
      [...current.images].every(([id, img]) => next.images.get(id) === img);
    if (
      current &&
      current.signature === next.signature &&
      sameArtwork &&
      [...current.targets].every(([id, old]) => {
        const now = next.targets.get(id);
        return (
          old.el === now?.el &&
          old.href === now.href &&
          (!old.options ||
            old.options.every((opt, i) => opt === now.options[i]))
        );
      })
    ) {
      if (force) ipc.send("surface", current.page);
      return;
    }
    next.page.rev = documentId + "-" + ++serial;
    // A radio selection needs a fresh command revision, but the same battle
    // sprites can stay painted. A new image or screen always resets the mask.
    if (
      sameArtwork &&
      current.page.kind === "attack" &&
      next.page.kind === "attack"
    )
      next.page.mediaRev = current.page.mediaRev ?? current.page.rev;
    current = next;
    globalThis.vcInlineMedia?.(
      next.page.mediaRev ?? next.page.rev,
      next.images,
    );
    ipc.send("surface", next.page);
  }
  function schedule() {
    // Coalesce bursts, but don't starve updates while site counters tick.
    if (timer === undefined) timer = setTimeout(refresh, 90);
  }
  ipc.on("inspect", () => refresh(true));
  // Battle commands use the page's own visible input, including its focus,
  // pointer and form handlers. Never construct a submit or a network request.
  let guardEvents;
  async function preparePress(el, report, request) {
    guardEvents?.abort();
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    await frame();
    const hitPoint = () => {
      const box = el.getBoundingClientRect();
      const x = Math.floor(box.left + box.width * (request.contact?.x ?? 0.5)),
        y = Math.floor(box.top + box.height * (request.contact?.y ?? 0.5));
      if (
        box.width < 1 ||
        box.height < 1 ||
        x < 0 ||
        y < 0 ||
        x >= innerWidth ||
        y >= innerHeight
      )
        return;
      const hit = document.elementFromPoint(x, y);
      if (
        hit &&
        (hit === el || (el.contains(hit) && hit.closest(controls) === el))
      )
        return { x, y };
    };
    if (!el.isConnected || current?.page.rev !== request.rev)
      return report("stale");
    if (!hitPoint())
      el.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: "instant",
      });
    // A just-shown view or a synchronous scroll can have a stale hit-test
    // surface for one frame. Recheck identity and geometry after painting.
    await frame();
    await frame();
    refresh();
    if (
      current?.page.rev !== request.rev ||
      current.targets.get(request.id)?.el !== el
    )
      return report("stale");
    const point = hitPoint();
    if (!point || disabled(el) || !visible(el)) return report("blocked");
    // Let the site paint its hover state with the original layout in place.
    // Never send a press to an element that moved or changed on hover.
    if (
      current.page.kind === "attack" &&
      /^attack\b/i.test(current.page.actions[Number(request.id)]?.label)
    ) {
      const hovered = await new Promise((resolve) => {
        const done = (ok) => {
          clearTimeout(timer);
          ipc.removeListener("battle-hovered", receive);
          resolve(ok);
        };
        const receive = (_, ticket) => {
          if (ticket === request.ticket) done(true);
        };
        const timer = setTimeout(() => done(false), 750);
        ipc.on("battle-hovered", receive);
        report("hover", point);
      });
      if (!hovered) return report("blocked");
      await frame();
      await frame();
      refresh();
      if (
        current?.page.rev !== request.rev ||
        current.targets.get(request.id)?.el !== el
      )
        return report("stale");
      const now = hitPoint();
      if (
        !now ||
        now.x !== point.x ||
        now.y !== point.y ||
        disabled(el) ||
        !visible(el)
      )
        return report("blocked");
    }
    const canUseKeyboard = el.matches(
      'button,input[type="submit"],input[type="button"],a[href]',
    );
    if (request.keyboard) {
      if (!canUseKeyboard) return report("blocked");
      el.focus({ preventScroll: true });
      if (document.activeElement !== el || !hitPoint())
        return report("blocked");
    }
    const events = new AbortController();
    guardEvents = events;
    const stop = () => events.abort();
    const capture = { capture: true, signal: events.signal };
    let blocked = false;
    const guard = (event) => {
      if (blocked || !el.isConnected || !event.composedPath().includes(el)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!blocked) report("blocked");
        blocked = true;
        if (event.type === "click" || event.type === "keyup") stop();
      } else if (event.type === "click") {
        report("click");
        // Submit and invalid events are fired by the default action of click.
        setTimeout(() => {
          stop();
          report("settled", { cancelled: event.defaultPrevented });
        }, 0);
      } else if (event.type === "keyup") {
        stop();
      }
    };
    const types = request.keyboard
      ? ["keydown", "keypress", "keyup", "click"]
      : ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
    for (const event of types) window.addEventListener(event, guard, capture);
    if (el.form) {
      el.form.addEventListener("invalid", () => report("invalid"), capture);
      el.form.addEventListener("submit", () => report("submit"), capture);
    }
    setTimeout(stop, 1000);
    report("point", { ...point, canUseKeyboard });
  }
  ipc.on("perform", (_, request) => {
    const native = Number.isSafeInteger(request?.ticket);
    const report = (type, data = {}) => {
      if (native)
        ipc.send("battle-input", {
          type,
          id: request.id,
          rev: request.rev,
          ticket: request.ticket,
          ...data,
        });
    };
    if (
      !current ||
      request?.rev !== current.page.rev ||
      typeof request.id !== "string"
    )
      return report("stale");
    refresh();
    if (!current || request.rev !== current.page.rev) return report("stale");
    const target = current.targets.get(request.id);
    if (!target || !target.el.isConnected) return report("stale");
    const action = current.page.actions[Number(request.id)];
    if (
      !action ||
      action.disabled ||
      (request.value !== undefined && !["text", "select"].includes(action.type))
    )
      return report("stale");
    const { el, options } = target,
      { value } = request;
    if (native) {
      if (action.type !== "button" || current.page.kind === "page")
        return report("stale");
      return preparePress(el, report, request);
    }
    if (
      action.type === "text" &&
      (typeof value !== "string" ||
        value.length > 4096 ||
        (el.maxLength >= 0 && value.length > el.maxLength))
    )
      return;
    if (
      action.type === "select" &&
      (typeof value !== "string" ||
        !/^(0|[1-9]\d*)$/.test(value) ||
        !options[Number(value)])
    )
      return;
    // Keep the current revision, image nodes and masks for an unchanged DOM.
    setTimeout(() => refresh(true), 90);
    if (action.type === "text" || action.type === "select") {
      if (options) el.selectedIndex = options[Number(value)].index;
      else el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } else if (
      current.page.kind === "page" &&
      el.matches('a[target="_blank"]') &&
      el.origin === location.origin &&
      !el.username &&
      !el.password
    ) {
      // Popups are blocked. Keep same-origin links in this view,
      // preserving the site's click handler and cancellation.
      const original = el.target;
      el.target = "_self";
      try {
        el.click();
      } finally {
        el.target = original;
      }
    } else el.click();
  });
  window.addEventListener(
    "DOMContentLoaded",
    () => {
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "style",
          "class",
          "hidden",
          "disabled",
          "aria-disabled",
          "aria-hidden",
          "aria-selected",
          "aria-checked",
          "aria-pressed",
          "aria-busy",
          "checked",
          "selected",
          "title",
          "aria-label",
          "href",
          "type",
          "inert",
          "readonly",
        ],
      });
      const imageChanged = (event) => {
        if (current && event.target instanceof HTMLImageElement) schedule();
      };
      document.addEventListener("load", imageChanged, true);
      document.addEventListener("error", imageChanged, true);
      window.addEventListener("change", schedule, true);
      window.addEventListener("resize", schedule);
      window.addEventListener("pageshow", schedule);
      refresh();
    },
    { once: true },
  );
})();
