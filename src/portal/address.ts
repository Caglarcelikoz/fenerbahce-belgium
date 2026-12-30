/** The address of a list with its filter. What is empty stays out of it. */
export const addressOf = (path: string, filter: Partial<Record<string, string>>, page = 1) => {
  const search = new URLSearchParams(Object.entries({ ...filter, sayfa: page > 1 ? String(page) : '' }).filter((entry): entry is [string, string] => !!entry[1]));
  return search.size ? `${path}?${search}` : path;
};
