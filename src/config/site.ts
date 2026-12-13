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
  // Optional contact details. `email` is shown on the Contact page, so leave it out to keep an address private.
  // `formKey` is the Web3Forms access key: it turns on the "Report a mistake" form (Contact page) and its footer
  // link. Reports go by email to the address the key was made with; the key is public and does not reveal it.
  contact?: { email?: string; formKey?: string };
  // The live address, used where a full https:// link is needed (the form's thank-you page).
  url: string;
};

export const site: SiteConfig = {
  name: "Quirino at a Glance",
  url: "https://quirinoataglance.vercel.app",
  contact: { formKey: "9d2ca218-73d0-414b-8337-83ad3baa4986" },
  homeCaption: "The Government Center.",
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
