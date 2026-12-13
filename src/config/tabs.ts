export type TabId = "overview" | "people" | "places" | "land" | "economy" | "government" | "history" | "sources";
export type Tab = { id: TabId; label: string; href: string };

// The Data Bank tab bar, in order.
export const TABS: Tab[] = [
  { id: "overview", label: "Overview", href: "/data-bank/" },
  { id: "people", label: "People", href: "/data-bank/people/" },
  { id: "places", label: "Places", href: "/data-bank/infrastructure/" },
  { id: "land", label: "Land", href: "/data-bank/environmental/" },
  { id: "economy", label: "Economy", href: "/data-bank/economic/" },
  { id: "government", label: "Government", href: "/government/" },
  { id: "history", label: "History", href: "/history/" },
  { id: "sources", label: "Sources", href: "/sources/" },
];
