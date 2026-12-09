// Plain-language names and one-line descriptions for the six Data Bank categories.
export const categoryInfo: Record<string, { title: string; text: string }> = {
  economic: {
    title: "Economy",
    text: "Output, income, poverty and how local government earns and spends.",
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
