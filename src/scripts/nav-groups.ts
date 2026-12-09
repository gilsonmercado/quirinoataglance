/*
 * Dropdown behaviour for the header's group menus (native <details>). Without script every group stays open as a
 * plain list. With it, and only while the inline row is showing (the header has the `is-wide` class), a group
 * opens on Enter, Space or click and closes on Escape (focus returns to its trigger), on a click outside it, and
 * when focus moves out of it; opening one closes the others. In the collapsed menu the groups are just open lists
 * and the browser's native light dismiss handles closing, so none of this runs there.
 * Returns a function that opens or closes every group at once.
 */
export function initNavGroups(header: HTMLElement) {
  const all = () => [...header.querySelectorAll("details")];
  const wide = () => header.classList.contains("is-wide");
  const close = (keep?: Element) => all().forEach((g) => g !== keep && (g.open = false));

  header.addEventListener("toggle", (e) => wide() && (e.target as HTMLDetailsElement).open && close(e.target as Element), true);
  header.addEventListener("keydown", (e) => {
    const g = e.key === "Escape" && wide() ? all().find((d) => d.open) : undefined;
    if (!g) return;
    const hadFocus = g.contains(document.activeElement);
    close();
    if (hadFocus) g.querySelector("summary")?.focus();
  });
  document.addEventListener("pointerdown", (e) => wide() && all().forEach((g) => g.contains(e.target as Node) || (g.open = false)));
  header.addEventListener("focusout", (e) => {
    const g = (e.target as Element).closest("details");
    if (wide() && g && e.relatedTarget && !g.contains(e.relatedTarget as Node)) g.open = false;
  });
  return (open: boolean) => all().forEach((g) => (g.open = open));
}
