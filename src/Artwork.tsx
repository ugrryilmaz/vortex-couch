import { useLayoutEffect, useState, useEffect } from "react";
import { ItemGlyph, isItem } from "./ItemGlyph";
import { Shapes } from "lucide-react";
import "./artwork.css";

// The game document keeps its own image elements. Only geometry and temporary
// IDs go between the two renderers. The UI stays opaque until layout succeeds.
let sequence = 0;
export function usePageImages(id: string) {
  useLayoutEffect(() => {
    const panel = document.getElementById("root")!;
    const api = window.couch;
    if (!api) return;
    let disposed = false,
      current = 0,
      ready = false,
      raf = 0,
      previous = "";
    const clear = () => {
      panel.style.maskImage = "";
      panel.style.maskComposite = "";
      panel.removeAttribute("data-inline");
    };
    let targets: { key: string; x: number; y: number; d: number }[] = [];
    const layout = () => {
      raf = 0;
      const next: typeof targets = [];
      if (!document.querySelector("aside")) {
        for (const el of document.querySelectorAll<HTMLElement>(
          "[data-media]",
        )) {
          const b = el.getBoundingClientRect();
          if (
            !el.dataset.media ||
            b.width < 10 ||
            b.top < 0 ||
            b.bottom > innerHeight
          )
            continue;
          const x = b.left + b.width / 2,
            y = b.top + b.height / 2;
          if (
            !el.contains(document.elementFromPoint(x, b.top + 2)) ||
            !el.contains(document.elementFromPoint(x, b.bottom - 2))
          )
            continue;
          const d = Math.floor(Math.min(b.width, b.height) * 0.76);
          next.push({
            key: el.dataset.media,
            x: Math.round(x - d / 2),
            y: Math.round(y - d / 2),
            d,
          });
          if (next.length === 64) break;
        }
      }
      const change = JSON.stringify(next);
      if (change === previous && ready) return;
      previous = change;
      targets = next;
      current = ++sequence;
      ready = true;
      clear();
      api.layout({ id, seq: current, slots: targets });
    };
    const schedule = () => {
      if (!disposed && !raf) raf = requestAnimationFrame(layout);
    };
    const scroll = () => {
      clear();
      ready = false;
      schedule();
    };
    const paint = api.paint((msg) => {
      if (
        msg.id !== id ||
        msg.seq !== current ||
        !ready ||
        document.querySelector("aside")
      )
        return;
      const masks = targets
        .filter((t) => msg.visible.includes(t.key))
        .map(({ x, y, d }) => {
          const radius = d * 0.63;
          return (
            "radial-gradient(circle at " +
            (x + d / 2) +
            "px " +
            (y + d / 2) +
            "px,transparent " +
            (radius - 1) +
            "px,#000 " +
            radius +
            "px)"
          );
        });
      if (!masks.length) return clear();
      panel.style.maskImage = masks.join(",");
      panel.style.maskComposite = "intersect";
      panel.dataset.inline = String(masks.length);
    });
    const obs = new MutationObserver(schedule);
    obs.observe(panel, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-media"],
    });
    const resize = new ResizeObserver(schedule);
    resize.observe(panel);
    window.addEventListener("resize", scroll);
    window.addEventListener("scroll", scroll, true);
    document.fonts.ready.then(schedule);
    schedule();
    return () => {
      disposed = true;
      resize.disconnect();
      obs.disconnect();
      window.removeEventListener("resize", scroll);
      window.removeEventListener("scroll", scroll, true);
      cancelAnimationFrame(raf);
      paint();
      clear();
      api.layout({ id, seq: ++sequence, slots: [] });
    };
  }, [id]);
}
let index: Promise<Set<string>> | undefined;
export function clearArtwork() {
  index = undefined;
}
function normalized(label: string) {
  return label
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
const lookup = (name: string) =>
  name
    .replace(/^wild\s+/i, "")
    .split(/[♂♀]|\b(?:level|lvl?|hp)\b\s*[.:\d]/i)[0]
    .replace(/\s*(?:[x×]?\s*\d[\d,]*|\(\d+\))\s*$/i, "")
    .trim();
const icons: Record<string, string> = {
  rarecandy: new URL("./art/candy-colors.png", import.meta.url).href,
  waterstone: new URL("./art/three-light-blue-diamonds.png", import.meta.url)
    .href,
  oranberry: new URL("./art/simple-blueberry.png", import.meta.url).href,
  hyperpotion: new URL("./art/green-potion.png", import.meta.url).href,
};
export function Artwork({
  label,
  detail,
  media,
  kind,
}: {
  label: string;
  detail?: string;
  media?: string;
  kind?: "pokemon" | "items";
}) {
  const word = lookup(label),
    base = normalized(word),
    item = kind === "items" || (!kind && isItem(word));
  const [custom, setCustom] = useState<{ key: string; uri: string } | null>(
    null,
  );
  const signature = [kind, label, detail].join("||");
  useEffect(() => {
    const api = window.couch;
    if (!api || media) return;
    let disposed = false;
    index ??= api.artIndex().then((arr) => new Set(arr));
    index
      .then(async (names) => {
        const keys = kind
          ? [kind + "/" + base]
          : [
              "items/" + base,
              "pokemon/" + base,
              "pokemon/" + normalized(lookup(detail || "")),
            ];
        const key = keys.find((k) => names.has(k));
        if (!key || disposed) return;
        const uri = await api.artRead(key);
        if (!disposed && uri) setCustom({ key: signature, uri });
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [signature, media]);
  const src =
    custom?.key === signature ? custom.uri : item ? icons[base] : undefined;
  if (!media && !kind && !item && !src) return null;
  return (
    <span
      className={"art-disc " + (item ? "art-item" : "art-partner")}
      data-media={media}
      aria-hidden
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : item ? (
        <ItemGlyph label={word} />
      ) : kind ? (
        <b>
          {word
            .split(/\s+/)
            .slice(0, 2)
            .map((v) => v.charAt(0))
            .join("")
            .toUpperCase()}
        </b>
      ) : (
        <Shapes />
      )}
    </span>
  );
}
