import { buildLegendSteps, legendItem, stepIndex, stepStyle } from "./atlas-map";
import { PENDING } from "./sortable-table";

type Leaflet = typeof import("leaflet");
type Box = { left: number; top: number; right: number; bottom: number };
type Figures = { href: string; population: string; households: string };

// The town named in ?town=, else the first one.
export function townFromQuery(search: string, ids: string[]): string {
  const wanted = new URLSearchParams(search).get("town");
  return wanted && ids.includes(wanted) ? wanted : ids[0];
}

// Which labels to show, given their boxes in order of importance: each one that lies inside the map
// and does not overlap a label already shown.
export function pickLabels(boxes: Box[], within: Box): boolean[] {
  const shown: Box[] = [];
  return boxes.map((b) => {
    const inside = b.left >= within.left && b.right <= within.right && b.top >= within.top && b.bottom <= within.bottom;
    const keep = inside && !shown.some((s) => b.left < s.right && s.left < b.right && b.top < s.bottom && s.top < b.bottom);
    if (keep) shown.push(b);
    return keep;
  });
}

// The figures are read from the town's table, so the map and the table cannot disagree.
// Keys are place ids: the link /towns/<town>/<slug> is the barangay <town>-<slug>.
function figuresOf(town: string): Map<string, Figures> {
  const rows = document.querySelectorAll(`[data-town-table="${town}"] tbody tr`);
  return new Map(
    [...rows].map((row) => {
      const href = row.querySelector("a")!.getAttribute("href")!;
      const [population, households] = [...row.querySelectorAll("td")].map((td) => td.textContent!.trim());
      return [href.split("/").slice(2).join("-"), { href, population, households }];
    }),
  );
}

// NaN for "Data pending", which the legend steps leave out.
const toNumber = (text: string | undefined) => Number(text?.replaceAll(",", "") || Number.NaN);

// Progressive enhancement: the tables are the primary view. A town whose map cannot be loaded leaves
// them and shows a note; choosing another town tries again.
export function initBarangayMap(): void {
  const holder = document.querySelector<HTMLElement>("[data-barangay-map]");
  if (!holder) return;
  const part = <T extends HTMLElement = HTMLElement>(name: string) => holder.querySelector<T>(`#barangay-${name}`)!;
  const select = part<HTMLSelectElement>("town");
  const view = part("view");
  const mapEl = part("map");
  const info = part("info");
  const legend = part("legend");
  const status = part("status");
  const error = part("error");

  let map: import("leaflet").Map | undefined;
  let drawn: import("leaflet").LayerGroup | undefined;
  // Largest shape first: when two names would collide, the larger barangay keeps its label.
  let labels: { id: string; span: HTMLElement; size: number }[] = [];
  let selected: { id: string; clear: () => void } | undefined;
  let latestRequest = 0;

  const declutter = () => {
    const ordered = [...labels].sort(
      (a, b) => Number(b.id === selected?.id) - Number(a.id === selected?.id) || b.size - a.size,
    );
    const keep = pickLabels(
      ordered.map((l) => l.span.getBoundingClientRect()),
      mapEl.getBoundingClientRect(),
    );
    ordered.forEach((l, i) => l.span.classList.toggle("is-hidden", !keep[i]));
  };

  const showInfo = (name: string, figures: Figures) => {
    const year = holder.dataset.year;
    const line = (text: string, tag = "p") => {
      const el = document.createElement(tag);
      el.textContent = text;
      return el;
    };
    const link = document.createElement("a");
    link.href = figures.href;
    link.textContent = "Open barangay page";
    const linkLine = document.createElement("p");
    linkLine.append(link);
    info.replaceChildren(
      line(name, "h3"),
      line(`Population (${year}): ${figures.population}`),
      line(`Households (${year}): ${figures.households}`),
      linkLine,
    );
  };

  const draw = (L: Leaflet, town: string, geo: GeoJSON.FeatureCollection) => {
    view.hidden = false;
    if (!map) {
      // No tile layer: polygons only. The attribution control is off; the credit is on the page.
      map = L.map(mapEl, { attributionControl: false, scrollWheelZoom: false, zoomSnap: 0.25 });
      map.on("zoomend moveend resize", declutter);
    }
    drawn?.remove();
    labels = [];
    selected = undefined;
    info.replaceChildren();

    const figures = figuresOf(town);
    const steps = buildLegendSteps(
      [...figures.values()].map((f) => toNumber(f.population)),
      5,
    );
    // Leaflet passes className on to each polygon, but its GeoJSONOptions type omits it.
    const options: import("leaflet").GeoJSONOptions & { className: string } = { className: "atlas-polygon" };
    const shapes = L.geoJSON(geo, options);
    map.invalidateSize();
    map.fitBounds(shapes.getBounds(), { animate: false });
    drawn = L.layerGroup([shapes]).addTo(map);

    shapes.eachLayer((layer) => {
      const shape = layer as import("leaflet").Polygon & { feature: GeoJSON.Feature };
      const { id, name } = shape.feature.properties as { id: string; name: string };
      const own = figures.get(id);
      const step = stepIndex(toNumber(own?.population), steps);
      shape.setStyle(stepStyle(step, steps.length));
      // An element, not a string: Leaflet would read a string as HTML.
      const tip = document.createElement("span");
      tip.textContent = name;
      shape.bindTooltip(tip, { sticky: true });
      // Not focusable: keyboard and screen reader users get the figures and links from the table.
      const element = shape.getElement()!;
      element.classList.toggle("atlas-pending", step < 0);
      element.setAttribute("role", "img");
      element.setAttribute("aria-label", name);

      const span = document.createElement("span");
      span.textContent = name;
      span.setAttribute("aria-hidden", "true");
      const marker = L.marker(shape.getCenter(), {
        icon: L.divIcon({ className: "barangay-label", html: span, iconSize: [0, 0] }),
        interactive: false,
        keyboard: false,
      }).addTo(drawn!);
      const box = shape.getBounds();
      labels.push({ id, span, size: (box.getEast() - box.getWest()) * (box.getNorth() - box.getSouth()) });

      shape.on("click", () => {
        if (!own) return;
        selected?.clear();
        shape.bringToFront();
        // A wide dark outline under a narrow light one, so one of the two shows on every fill.
        const outline = ["barangay-halo", "barangay-ring"].map((className) =>
          L.polygon(shape.getLatLngs() as import("leaflet").LatLng[][], { className, interactive: false, fill: false }).addTo(drawn!),
        );
        // The name moves above the shape so it does not cover it, unless that would leave the map.
        const above = L.latLng(shape.getBounds().getNorth(), shape.getCenter().lng);
        if (map!.latLngToContainerPoint(above).y > span.offsetHeight * 2) {
          marker.setLatLng(above);
          span.classList.add("is-above");
        }
        span.classList.add("is-selected");
        selected = {
          id,
          clear: () => {
            outline.forEach((line) => line.remove());
            marker.setLatLng(shape.getCenter());
            span.classList.remove("is-selected", "is-above");
          },
        };
        showInfo(name, own);
        declutter();
      });
    });
    declutter();

    legend.replaceChildren(
      ...steps.map((s, i) =>
        legendItem(i, steps.length, `${Math.round(s.min).toLocaleString("en-US")} to ${Math.round(s.max).toLocaleString("en-US")} persons`),
      ),
      legendItem(-1, steps.length, PENDING),
    );
    const townName = select.selectedOptions[0].textContent!.trim();
    mapEl.setAttribute("aria-label", `Map of the barangays of ${townName}`);
    status.textContent = `Map of ${townName}, coloured by population.`;
  };

  // Only the chosen town's boundary file is fetched.
  const show = async () => {
    const request = ++latestRequest;
    const town = select.value;
    try {
      const response = await fetch(`/geo/barangays/${town}.geojson`);
      if (!response.ok) throw new Error(`boundary file: ${response.status}`);
      const geo = await response.json();
      const [{ default: L }] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
      if (request !== latestRequest) return; // another town was chosen meanwhile
      error.hidden = true;
      draw(L, town, geo);
    } catch {
      if (request !== latestRequest) return;
      error.hidden = false;
      view.hidden = true;
      status.textContent = "";
    }
  };

  select.value = townFromQuery(location.search, [...select.options].map((o) => o.value));
  part("controls").hidden = false;
  select.addEventListener("change", show);
  void show();
}
