type ChartSpec = {
  kind: "line" | "bar";
  labels: string[];
  datasets: { label: string; data: (number | null)[] }[];
};

const SERIES_VARS = ["--color-primary", "--color-text-muted", "--color-dark"];

// Chart.js is imported dynamically, and only when a chart exists on the page.
export async function initCharts(root: ParentNode = document): Promise<void> {
  const holders = Array.from(root.querySelectorAll<HTMLElement>("[data-chart]"));
  if (holders.length === 0) return;
  const { Chart, registerables } = await import("chart.js");
  Chart.register(...registerables);
  const css = getComputedStyle(document.documentElement);
  const colour = (name: string) => css.getPropertyValue(name).trim();
  for (const holder of holders) {
    const canvas = holder.querySelector("canvas");
    if (!canvas) continue;
    let spec: ChartSpec;
    try {
      spec = JSON.parse(holder.dataset.chart ?? "");
    } catch {
      continue;
    }
    new Chart(canvas, {
      type: spec.kind,
      data: {
        labels: spec.labels,
        datasets: spec.datasets.map((d, i) => {
          const c = colour(SERIES_VARS[i % SERIES_VARS.length]);
          return {
            label: d.label,
            data: d.data,
            borderColor: c,
            backgroundColor: c,
            borderDash: spec.kind === "line" && i % 2 === 1 ? [6, 4] : [],
            spanGaps: false,
          };
        }),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        color: colour("--color-text"),
        scales: {
          x: { ticks: { color: colour("--color-text") } },
          y: { ticks: { color: colour("--color-text") }, beginAtZero: spec.kind === "bar" },
        },
        plugins: { legend: { display: spec.datasets.length > 1 } },
      },
    });
    holder.hidden = false;
  }
}
