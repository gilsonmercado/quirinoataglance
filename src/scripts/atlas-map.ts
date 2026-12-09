import { PENDING } from "./sortable-table";

export type Step = { min: number; max: number };

type Measure = { key: string; label: string; decimals: number; unit: string };
type TownSpec = { id: string; name: string; values: Record<string, { value: number; text: string } | null> };
type AtlasSpec = { geoUrl: string; measures: Measure[]; towns: TownSpec[] };

const PALETTE = ["--map-step-1", "--map-step-2", "--map-step-3", "--map-step-4", "--map-step-5"];
const OUTLINES = ["--map-outline-1", "--map-outline-2", "--map-outline-3", "--map-outline-4", "--map-outline-5"];
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const paletteIndex = (index: number, count: number) =>
  count <= 1 ? 0 : Math.round((index * (PALETTE.length - 1)) / (count - 1));
const STEP_COUNT = PALETTE.length;

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

// Equal-width, contiguous steps from the lowest to the highest value that exists.
// Empty, null and non-finite values are left out; no values means no steps.
export function buildLegendSteps(values: number[], steps: number): Step[] {
  const real = values.filter(isNumber);
  if (real.length === 0 || steps < 1) return [];
  const min = Math.min(...real);
  const max = Math.max(...real);
  if (min === max) return [{ min, max }];
  const width = (max - min) / steps;
  return Array.from({ length: steps }, (_, i) => ({
    min: i === 0 ? min : min + width * i,
    max: i === steps - 1 ? max : min + width * (i + 1),
  }));
}

// Index of the step holding the value, or -1 when there is no value.
export function stepIndex(value: number | null | undefined, steps: Step[]): number {
  if (!isNumber(value) || steps.length === 0) return -1;
  const i = steps.findIndex((s, n) => value < s.max || n === steps.length - 1);
  return i;
}

const paletteColour = (index: number, count: number) => token(PALETTE[paletteIndex(index, count)]);
const outlineColour = (index: number, count: number) => token(OUTLINES[paletteIndex(index, count)]);
const pendingColour = () => token("--map-pending");
const pendingOutline = () => token("--color-text");

const fmt = (n: number, decimals: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

function showError(root: HTMLElement) {
  root.querySelector<HTMLElement>("#atlas-error")?.removeAttribute("hidden");
  root.querySelector<HTMLElement>("#atlas-controls")?.setAttribute("hidden", "");
  root.querySelector<HTMLElement>("#atlas-map")?.setAttribute("hidden", "");
}

// Progressive enhancement: the table is the primary view. Any failure leaves the table and shows a note.
export async function initAtlasMap(root: ParentNode = document): Promise<void> {
  const holder = root.querySelector<HTMLElement>("[data-atlas]");
  if (!holder) return;
  try {
    const spec: AtlasSpec = JSON.parse(holder.dataset.atlas ?? "");
    const response = await fetch(spec.geoUrl);
    if (!response.ok) throw new Error(`boundary file: ${response.status}`);
    const geo = await response.json();
    const [{ default: L }] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
    draw(holder, spec, geo, L);
  } catch {
    showError(holder);
  }
}

function draw(holder: HTMLElement, spec: AtlasSpec, geo: GeoJSON.FeatureCollection, L: typeof import("leaflet")) {
  const mapEl = holder.querySelector<HTMLElement>("#atlas-map")!;
  const controls = holder.querySelector<HTMLElement>("#atlas-controls")!;
  const select = holder.querySelector<HTMLSelectElement>("#atlas-colour-by")!;
  const legend = holder.querySelector<HTMLElement>("#atlas-legend")!;
  const status = holder.querySelector<HTMLElement>("#atlas-status")!;
  const townById = new Map(spec.towns.map((t) => [t.id, t]));

  mapEl.hidden = false;
  controls.hidden = false;
  legend.hidden = false;
  // No tile layer: polygons only. The attribution control is off; the credit is on the page.
  const map = L.map(mapEl, { zoomControl: true, attributionControl: false, scrollWheelZoom: false });
  const layers: { layer: import("leaflet").Path; town: TownSpec | undefined; name: string }[] = [];
  // Leaflet passes className on to each polygon, but its GeoJSONOptions type omits it, so the type adds
  // only that one property (any other misspelt option is still an error).
  const options: import("leaflet").GeoJSONOptions & { className: string } = {
    className: "atlas-polygon",
    onEachFeature: (feature, layer) => {
      const id = feature.properties?.id as string;
      layers.push({ layer: layer as import("leaflet").Path, town: townById.get(id), name: feature.properties?.name ?? id });
    },
  };
  const group = L.geoJSON(geo, options).addTo(map);
  map.fitBounds(group.getBounds());

  const paint = () => {
    const measure = spec.measures.find((m) => m.key === select.value) ?? spec.measures[0];
    const steps = buildLegendSteps(
      spec.towns.flatMap((t) => (t.values[measure.key] ? [t.values[measure.key]!.value] : [])),
      STEP_COUNT,
    );
    for (const { layer, town, name } of layers) {
      const v = town?.values[measure.key] ?? null;
      const i = stepIndex(v?.value ?? null, steps);
      const label = `${name}: ${v ? v.text : PENDING}`;
      layer.setStyle(
        i < 0
          ? { fillColor: pendingColour(), color: pendingOutline() }
          : { fillColor: paletteColour(i, steps.length), color: outlineColour(i, steps.length) },
      );
      layer.unbindTooltip();
      layer.bindTooltip(label, { sticky: true });
      const el = layer.getElement();
      if (el) {
        el.classList.toggle("atlas-pending", i < 0);
        el.setAttribute("role", "img");
        el.setAttribute("aria-label", label);
      }
    }
    legend.replaceChildren(
      ...steps.map((s, i) => item(paletteColour(i, steps.length), outlineColour(i, steps.length), `${fmt(s.min, measure.decimals)} to ${fmt(s.max, measure.decimals)}${measure.unit ? ` ${measure.unit}` : ""}`)),
      item(pendingColour(), pendingOutline(), PENDING, true),
    );
    status.textContent = `Map coloured by ${measure.label}.`;
  };
  const item = (colour: string, outline: string, text: string, pending = false) => {
    const li = document.createElement("li");
    const sw = document.createElement("span");
    sw.className = pending ? "swatch atlas-pending" : "swatch";
    sw.style.backgroundColor = colour;
    sw.style.borderColor = outline;
    sw.setAttribute("aria-hidden", "true");
    li.append(sw, document.createTextNode(text));
    return li;
  };
  select.addEventListener("change", paint);
  paint();
}
