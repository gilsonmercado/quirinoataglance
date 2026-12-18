// Plain-language names and one-line descriptions for the six Data Bank categories.
export const categoryInfo: Record<string, { title: string; text: string }> = {
  economic: {
    title: "Economy",
    text: "The size of the economy, poverty, farming and the money of the provincial government.",
  },
  social: {
    title: "People",
    text: "How many people live here, how they are grouped and how fast the population changes.",
  },
  infrastructure: {
    title: "Public places",
    text: "Counts of schools, health facilities, offices, markets and other places people use.",
  },
  environmental: {
    title: "Land and climate",
    text: "Land area, height above sea level, rainfall, temperature and rivers.",
  },
  institutional: {
    title: "Government",
    text: "How many municipalities and barangays the province is divided into.",
  },
  other: {
    title: "Other figures",
    text: "Figures that do not fit the other groups, such as registered voters.",
  },
};

// Where each category is shown. People (social) has its own tab page, which also shows registered voters, the
// one figure of "other"; the old /data-bank/social and /data-bank/other addresses forward there. Public places (infrastructure) is the Places tab, and /data-bank/infrastructure forwards there too. Land and climate (environmental) is the Land tab, and /data-bank/environmental forwards there. Economy (economic) is the Economy tab, and /data-bank/economic forwards there (astro.config.mjs).
export const PEOPLE_HREF = "/data-bank/people/";
export const PLACES_HREF = "/data-bank/places/";
export const LAND_HREF = "/data-bank/land/";
export const ECONOMY_HREF = "/data-bank/economy/";
export const categoryHref = (id: string) =>
  id === "social" || id === "other" ? PEOPLE_HREF : id === "infrastructure" ? PLACES_HREF : id === "environmental" ? LAND_HREF : id === "economic" ? ECONOMY_HREF : `/data-bank/${id}`;
// The categories with an entry of their own in the Data menu and on the Data Bank index.
export const LISTED_CATEGORIES: string[] = Object.keys(categoryInfo).filter((id) => id !== "other");
