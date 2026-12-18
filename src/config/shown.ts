// Which indicators each page shows. Pages and the pending report both read from here,
// so the report never asks for a figure the site would not display.

// What the births and deaths sections show: the province on the People page, and every town in its town table
// (the town page itself shows births and deaths only).
export const VITAL = {
  births: "births_registered",
  deaths: "deaths_registered",
  infant: "infant_deaths_registered",
  maternal: "maternal_deaths_registered",
} as const;
export const VITAL_INDICATORS: string[] = Object.values(VITAL);

// The indicators on every town page (key figures and charts), and the births and deaths in the People page table.
export const TOWN = {
  population: "population",
  growth: "population_growth_pa",
  share: "population_share_province",
  area: "land_area_km2",
  density: "density_per_km2",
} as const;
// Lowest, average and highest elevation: on every town page, in the Land and climate page table, and for the province.
export const ELEVATION_INDICATORS: string[] = ["elevation_lowest_m", "elevation_average_m", "elevation_highest_m"];
export const TOWN_INDICATORS: string[] = [...Object.values(TOWN), ...VITAL_INDICATORS, ...ELEVATION_INDICATORS];

// Columns of the Towns index table (a subset of the town page figures).
export const TOWN_TABLE_INDICATORS: string[] = [TOWN.population, TOWN.share, TOWN.growth, TOWN.area];

// The Atlas colour-by choices; each maps to one town indicator.
export const ATLAS_MEASURES = [
  { key: "population", indicator: TOWN.population, label: "Population" },
  { key: "density", indicator: TOWN.density, label: "Population density" },
  { key: "growth", indicator: TOWN.growth, label: "Growth per year" },
];

// Homepage key figures, always for the province: the figure cards beside the home page photo (HomeOverview.astro).
export const HOME_FIGURES = [
  { label: "People", indicator: "population" },
  { label: "Population growth per year", indicator: "population_growth_pa" },
  { label: "Municipalities", indicator: "municipality_count" },
  { label: "Barangays", indicator: "barangay_count" },
  { label: "Households", indicator: "households" },
  { label: "People per household", indicator: "persons_per_household" },
  { label: "Land area", indicator: "land_area_km2" },
  { label: "People per square kilometre", indicator: "density_per_km2" },
  { label: "Urban population", indicator: "urban_population_pct" },
];

// What the Economy page (/data-bank/economic) shows, always for the province: these series, every industry
// (ids that start with the prefix) and the local government indicators, which are still pending.
export const ECONOMY = {
  gdp: "gdp_current_php",
  perPerson: "gdp_per_person_php",
  growth: "gdp_growth_pct",
  poverty: "poverty_incidence_pct",
  povertyLow: "poverty_margin_low_pct",
  povertyHigh: "poverty_margin_high_pct",
  povertyLine: "poverty_line_php",
  incomeClass: "income_class",
  palay: "palay_production_t",
  corn: "corn_production_t",
} as const;
export const ECONOMY_INDUSTRY_PREFIX = "gdp_industry_";
// Other crops (metric tons), livestock and poultry (head) and fish (metric tons): ids that start with one of these.
export const ECONOMY_FARM_PREFIXES = ["farm_", "livestock_", "fish_"];
export const ECONOMY_LOCAL_GOVERNMENT = ["lgu_income_php", "lgu_expenditure_php", "income_class_text"];

// Indicators that stay defined in data/indicators.csv but are not shown on any page and are not counted as
// missing: PSA publishes age head counts only, and the site never computes shares, so the pages show the
// counts (age_*_count) instead. Remove an id here if PSA starts publishing that percentage.
export const ON_HOLD_INDICATORS: string[] = ["age_under15_pct", "age_15_64_pct", "age_65plus_pct"];

// The four homepage tiles. Figures are always for the province, so the pending report already covers them
// (the province shows every indicator). A test in report-pending.test.ts checks that each tile indicator id
// is defined in data/indicators.csv and is not in ON_HOLD_INDICATORS.
export type TileSpec = {
  title: string;
  href: string;
  tone: "people" | "land" | "economy" | "towns";
  figures?: { indicator: string; noun?: string }[];
};
export const HOME_TILES: TileSpec[] = [
  { title: "People", href: "/data-bank/people", tone: "people", figures: [{ indicator: "population", noun: "people" }] },
  { title: "Land & Maps", href: "/atlas", tone: "land", figures: [{ indicator: "land_area_km2" }] },
  { title: "Economy", href: "/data-bank/economic", tone: "economy", figures: [{ indicator: "gdp_current_php", noun: "PHP million produced in a year" }] },
  {
    title: "Towns & Barangays",
    href: "/towns",
    tone: "towns",
    figures: [
      { indicator: "municipality_count", noun: "towns" },
      { indicator: "barangay_count", noun: "barangays" },
    ],
  },
];

// Monthly climate figures (January first) and every climate indicator the Land and climate page shows.
export const RAIN_MONTHS: string[] = Array.from({ length: 12 }, (_, i) => `rainfall_m${String(i + 1).padStart(2, "0")}_mm`);
export const TEMP_MONTHS: string[] = Array.from({ length: 12 }, (_, i) => `temperature_m${String(i + 1).padStart(2, "0")}_c`);
export const CLIMATE_INDICATORS: string[] = [...RAIN_MONTHS, ...TEMP_MONTHS, "rainfall_annual_mm", "temperature_mean_c"];

// What the Land tab (/data-bank/land/) shows, always for the province, plus the months above.
// Elevation is also in the town table and on every town page. Rainy days have no source yet: the page says "Data pending".
export const LAND = {
  area: "land_area_km2",
  elevationLowest: "elevation_lowest_m",
  elevationAverage: "elevation_average_m",
  elevationHighest: "elevation_highest_m",
  rainfall: "rainfall_annual_mm",
  temperature: "temperature_mean_c",
} as const;
