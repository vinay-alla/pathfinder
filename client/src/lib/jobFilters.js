export const EMPTY_FILTERS = { source: "", location: "", remote: "", days: "", english: "1" };

/** Leaves out empty filters. */
export const toQuery = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== "" && v !== null && v !== undefined));
