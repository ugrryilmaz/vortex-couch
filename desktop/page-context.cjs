// Included inside the isolated surface preload. Only enrich display text.
function pageContext(
  page,
  targets,
  root,
  { visible, caption, clean, linesOf, controls, secret, images },
) {
  if (
    page.kind !== "page" ||
    page.roster ||
    /^\/(?:pokemart|change-attacks)(?:\/|$)/i.test(location.pathname) ||
    /^change attacks\b/i.test(page.title) ||
    page.actions.some((a) => a.group === "Moves" || a.unitPrice)
  )
    return;

  const tables = new Map();
  const rows = new Map();
  const imageKeys = new Map([...images].map(([key, img]) => [img, key]));
  const nameColumn =
    /^(?:(?:item|pok.mon|trainer|team|clan) )?name$|^(?:item|pok.mon|trainer|training account|team|clan|opponent|member|subject)$/i;
  const purpose = /^(buy|sell)$/i;
  const useful = (text) =>
    text.length <= 80 &&
    /\p{L}/u.test(text) &&
    !secret.test(text) &&
    !/\[link\]|@|(?:^|\s)\//i.test(text)
      ? text
      : "";

  function findHeader(table) {
    // Row-spanning cells can shift columns on later rows. Withhold the
    // column instead of guessing which operation a target performs.
    if (table.querySelector('[rowspan]:not([rowspan="1"])')) return;
    const candidates = table.tHead?.rows || table.rows;
    const count = Math.min(candidates.length, 6);
    for (let i = 0; i < count; i++) {
      const row = candidates[table.tHead ? count - 1 - i : i];
      if (!visible(row) || row.cells.length < 2) continue;
      const cells = [...row.cells];
      const labels = cells.map((c) => useful(caption(c)).replace(/:$/, ""));
      // Some site tables mark up all headings with td.
      if (
        table.tHead ||
        cells.every((c) => c.matches("th,[role=columnheader]")) ||
        (labels.some((l) => nameColumn.test(l)) &&
          labels.some((l) =>
            /^(quantity|buy|sell|price|options|actions?)$/i.test(l),
          ))
      )
        return {
          row,
          cells,
          labels: new Map(cells.map((c, j) => [c, labels[j]])),
        };
    }
  }

  function readRow(row, table) {
    if (!tables.has(table)) tables.set(table, findHeader(table));
    const header = tables.get(table);
    const cells = [...row.cells];
    const shown = cells.filter(visible);
    const columns = new Map();
    if (header && row.rowIndex > header.row.rowIndex) {
      // Prefer the structural columns. If only one row omitted hidden
      // cells, align the visible cells when their widths agree.
      const width = (list) => list.reduce((n, c) => n + c.colSpan, 0);
      const all = width(cells) === width(header.cells);
      const body = all ? cells : shown;
      const head = all ? header.cells : header.cells.filter(visible);
      if (width(body) === width(head)) {
        let pos = 0,
          end = 0,
          index = -1;
        for (const cell of body) {
          while (pos >= end) end += head[++index].colSpan;
          pos += cell.colSpan;
          if (pos <= end) {
            const label = header.labels.get(head[index]);
            if (label && !/^actions?$/i.test(label)) columns.set(cell, label);
          }
        }
      }
    }
    const named = shown.filter(
      (c) =>
        c.matches("th[scope=row],[role=rowheader]") ||
        nameColumn.test(columns.get(c)),
    );
    // A linked item name is still a name. Without an explicit name column,
    // avoid treating a neighbouring button or destination as the subject.
    for (const cell of named.length ? named : shown.slice(0, 3)) {
      if (!named.length && (columns.has(cell) || cell.querySelector(controls)))
        continue;
      const skip = new Set(
        cell.querySelectorAll("button,select,textarea,table,[role=button]"),
      );
      const name = useful(clean(linesOf(cell, skip, 2).join(" ")));
      if (name) {
        const image = [...cell.querySelectorAll("img")].find((img) =>
          imageKeys.has(img),
        );
        return { columns, name, image, cells: shown };
      }
    }
    return { columns };
  }

  function fieldLabel(el) {
    // Explicit labels and accessible names were already handled in surface.
    // Accept a short inline prompt only if it belongs to this one field.
    const box = el.parentElement;
    if (
      !box ||
      box === root ||
      box.querySelectorAll("select,input:not([type=hidden]),textarea")
        .length !== 1
    )
      return "";
    const lines = linesOf(box, new Set(box.querySelectorAll(controls)), 2);
    if (lines.length !== 1 || !/:$/.test(lines[0])) return "";
    return useful(clean(lines[0].slice(0, -1)));
  }

  for (const a of page.actions) {
    const el = targets.get(a.id)?.el;
    if (!el) continue;
    const cell = el.closest("td,th");
    const row = cell?.closest("tr");
    const table = row?.closest("table");
    if (table && root.contains(table)) {
      if (!rows.has(row)) {
        const data = readRow(row, table);
        rows.set(row, data);
        // Keep line indices stable for the image overlay. Only label values
        // when the original line matches the complete pair of visible cells.
        if (data.name && data.cells) {
          const inventory = /^\/inventory\/?$/i.test(location.pathname);
          const trainer = /^\/battle-search\/?$/i.test(location.pathname);
          const cell = data.cells.find(
            (c) =>
              (inventory && /^quantity$/i.test(data.columns.get(c))) ||
              (trainer && /^your pok.mon type$/i.test(data.columns.get(c))),
          );
          const value =
            cell && !cell.querySelector(controls) && clean(caption(cell));
          if (value) {
            const line = page.lines.indexOf(clean(data.name + " " + value));
            if (line !== -1)
              page.lines[line] =
                data.name +
                " · " +
                (inventory ? "Quantity " : "Your type ") +
                value;
          }
        }
      }
      const { name, columns, image } = rows.get(row);
      if (name && name !== a.label) a.context = name;
      const column = columns.get(cell);
      if (column) a.column = column;
      if (image && !a.media && purpose.test(column)) {
        // Each visible copy needs its own slot, backed by the item's existing image.
        a.media = "m" + images.size;
        images.set(a.media, image);
      }
    }

    if (!a.context && (!a.detail || a.type !== "button")) {
      const section = el.closest("fieldset,section,article,li,.card");
      if (section && root.contains(section)) {
        const heading = section.querySelector(
          ":scope > :is(legend,h2,h3,h4,h5)",
        );
        const title = heading && useful(caption(heading));
        if (title && title !== page.title && title !== a.label)
          a.context = title;
      }
    }
    if (
      a.type === "button" &&
      purpose.test(a.column) &&
      /^pok[eé](mart|bay)$/i.test(a.label)
    ) {
      const preposition = /mart$/i.test(a.label) ? "at" : "on";
      a.label = `${a.column} ${preposition} ${a.label}`;
    }
    if (
      !["text", "select"].includes(a.type) ||
      !/^(select|text|quantity|qty)$/i.test(a.label)
    )
      continue;
    if (
      purpose.test(a.column) &&
      a.options?.length &&
      a.options.every((v) => /^\d+$/.test(v))
    ) {
      a.label = "Quantity to " + a.column.toLowerCase();
    } else if (/^(select|text)$/i.test(a.label)) {
      const column = purpose.test(a.column) ? a.column + " options" : a.column;
      a.label = fieldLabel(el) || column || a.label;
    }
  }
}
