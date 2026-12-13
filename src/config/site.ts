import type { NavSpec } from "../lib/nav";

type SiteConfig = {
  name: string;
  tagline: string;
  disclaimer: string;
  // Structure only: the Data and Towns lists are composed at build from categories.ts and places.csv (see src/lib/nav.ts).
  nav: NavSpec[];
  cta: { label: string; href: string };
  searchHref: string;
  // One line under the home page photo. Change it when the photo in data/images.csv changes.
  homeCaption?: string;
  // Optional: add `contact: { email: "..." }` once the owner supplies one.
  contact?: { email?: string };
};

export const site: SiteConfig = {
  name: "Quirino at a Glance",
  homeCaption: "The province's name in letters outside the Quirino Province Museum and Library, in Cabarroguis.",
  tagline: "Data, maps and plans for Quirino province, in plain language.",
  disclaimer:
    "Quirino at a Glance is an independent project. It is not run by, or affiliated with, any government office. Figures are compiled from public sources listed on the Sources page.",
  nav: [
    { label: "Home", href: "/" },
    {
      label: "About",
      items: [
        { label: "About the project", href: "/about" },
        { label: "History and culture", href: "/history" },
        { label: "Featured places", href: "/places" },
        { label: "Sources", href: "/sources" },
        { label: "Glossary", href: "/glossary" },
      ],
    },
    { label: "Data", items: "categories" },
    {
      label: "Atlas",
      items: [
        { label: "Town map", href: "/atlas" },
        { label: "Barangay map", href: "/atlas/barangays" },
      ],
    },
    { label: "Towns", items: "towns" },
    { label: "Plans & Reports", href: "/plans-and-reports" },
    { label: "Contact", href: "/contact" },
  ],
  cta: { label: "Data Bank", href: "/data-bank" },
  searchHref: "/search",
};
