// Census years and the dates people were counted. Each date was read from PSA material:
// - 1939 to 2007: header rows of PSA's 2007 Census of Population, Table 1, "Population Enumerated in Various
//   Censuses by Province: 1903 to 2007" (Internet Archive item PhilippinesCensusofPopulationLGUs19032007).
// - 2010, 2015, 2020, 2024: column titles of the PSA OpenSTAT table "Population and Annual Population Growth
//   Rate ... Based on the 2010, 2015, 2020 and 2024 Population Census" (01 May 2010, 01 August 2015,
//   01 May 2020, 01 July 2024).
export const CENSUS_DATES: Record<number, string> = {
  1939: "1939-01-01",
  1948: "1948-10-01",
  1960: "1960-02-15",
  1970: "1970-05-06",
  1975: "1975-05-01",
  1980: "1980-05-01",
  1990: "1990-05-01",
  1995: "1995-09-01",
  2000: "2000-05-01",
  2007: "2007-08-01",
  2010: "2010-05-01",
  2015: "2015-08-01",
  2020: "2020-05-01",
  2024: "2024-07-01",
};

// The five provinces of Cagayan Valley (Region II), as place ids in data/places.csv.
export const CAGAYAN_VALLEY = ["batanes", "cagayan", "isabela", "nueva-vizcaya", "quirino"];
