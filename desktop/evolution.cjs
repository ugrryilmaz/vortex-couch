// The replacement question can be a sibling of an empty, styled label.
// Bind it only to a unique checkbox belonging to this evolution form.
function evolutionView(
  page,
  targets,
  root,
  { visible, mediaFor, moveHint, caption, linesOf, secret, add, disabled },
) {
  const submits = page.actions.filter(
    (a) => a.type === "button" && /^evolve!?$/i.test(a.label),
  );
  if (!submits.length) return;
  for (const submit of submits) {
    submit.warning = true;
    delete submit.detail;
    submit.context = page.title;
  }
  const control = targets.get(submits[0].id).el;
  const owner = control.form ?? control.closest("form");
  const question = /^replace .+ attacks with .+\?/i;
  const asks = linesOf(root).some((line) => question.test(line));
  const boxes = [...root.querySelectorAll('input[type="checkbox"]')].filter(
    (box) => box.form === owner,
  );
  if (!asks && !boxes.length) return;
  const box =
    asks && boxes.length === 1 && submits.length === 1 ? boxes[0] : null;
  const toggle =
    box &&
    !box.closest("[inert],button,a[href]") &&
    !secret.test([box.name, box.id, box.autocomplete].join(" ")) &&
    (visible(box) || [...box.labels].some(visible)) &&
    (page.actions.find((a) => targets.get(a.id).el === box) ||
      add(box, {
        type: "check",
        label: "Replace attacks",
        selected: box.checked,
        disabled: [...box.labels].some(disabled),
      }));
  if (!toggle || toggle.disabled) {
    for (const submit of submits) {
      submit.disabled = true;
      submit.unavailable = "Cannot verify which attacks to use";
    }
    return;
  }
  toggle.label = "Replace attacks";
  toggle.detail = toggle.selected
    ? "Use the evolved form’s attacks"
    : "Keep current attacks";
  submits[0].context = toggle.detail;
  if (page.actions.length !== 2) return;
  const { lines } = page;
  const announcement = /^your (.+?) will evolve into (.+?)\.?$/i;
  const names = lines
    .find((line) => announcement.test(line))
    ?.match(announcement);
  const headings = lines.flatMap((line, i) =>
    /['’]s attacks$/i.test(line) ? [i] : [],
  );
  if (!names || headings.length !== 2) return;
  if (
    !headings.every((at, i) => {
      const species = lines[at].replace(/['’]s attacks$/i, "").toLowerCase();
      return (" " + names[i + 1].toLowerCase()).endsWith(" " + species);
    })
  )
    return;
  const [first, second] = headings;
  const end = lines.findIndex((line) => question.test(line));
  const current = lines.slice(first + 1, second);
  const evolved = lines.slice(second + 1, end < 0 ? undefined : end);
  if (
    !current.length ||
    current.length > 4 ||
    current.length !== evolved.length
  )
    return;

  const sprites = [...root.querySelectorAll("img")].filter(
    (img) =>
      visible(img) &&
      !moveHint(img) &&
      img.naturalWidth >= 40 &&
      img.naturalHeight >= 40 &&
      img.naturalWidth < img.naturalHeight * 2,
  );
  const rows = [...root.querySelectorAll("div,li,tr,p,td")]
    .filter(visible)
    .map((el) => ({ el, text: caption(el) }));
  const side = (name, moves, index) => {
    const sprite =
      sprites.find((img) => [img.alt, img.title].includes(name)) ??
      (sprites.length === 2 ? sprites[index] : undefined);
    return {
      name,
      media: mediaFor(sprite),
      moves: moves.map((label) => {
        const at = rows.findIndex((row) => row.text === label);
        return {
          label,
          hint: at < 0 ? undefined : moveHint(rows.splice(at, 1)[0].el),
        };
      }),
    };
  };
  page.evolution = {
    before: side(names[1], current, 0),
    after: side(names[2], evolved, 1),
    toggleId: toggle.id,
    submitId: submits[0].id,
    notes: [
      ...lines.slice(0, first),
      ...(end < 0 ? [] : lines.slice(end + 1)),
    ].filter((line) => line !== names[0]),
  };
}
