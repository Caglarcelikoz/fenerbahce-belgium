/** Google Maps with the way to an address already filled in. A plain link: nothing is asked from Google before someone opens it. */
export const routeTo = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

/** The map itself. The key is meant to be public; at Google it only works for this map on our own address. */
export const mapOf = (address: string, key: string, language: string) =>
  `https://www.google.com/maps/embed/v1/place?${new URLSearchParams({ key, q: address, language })}`;
