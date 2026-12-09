// Unique, readable element ids for components that can appear several times on one page.
let counter = 0;
export const nextId = (prefix: string): string => `${prefix}-${++counter}`;
