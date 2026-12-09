type SiteConfig = {
  name: string;
  tagline: string;
  disclaimer: string;
  nav: { label: string; href: string }[];
  // Optional: add `contact: { email: "..." }` once the owner supplies one.
  contact?: { email?: string };
};

export const site: SiteConfig = {
  name: "Quirino at a Glance",
  tagline: "Data, maps and plans for Quirino province, in plain language.",
  disclaimer:
    "Quirino at a Glance is an independent project. It is not run by, or affiliated with, any government office. Figures are compiled from public sources listed on the Sources page.",
  nav: [
    { label: "Home", href: "/" },
    { label: "Data Bank", href: "/data-bank" },
    { label: "Atlas", href: "/atlas" },
    { label: "Towns", href: "/towns" },
    { label: "Plans & Reports", href: "/plans-and-reports" },
    { label: "Glossary", href: "/glossary" },
    { label: "Sources", href: "/sources" },
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
  ],
};
