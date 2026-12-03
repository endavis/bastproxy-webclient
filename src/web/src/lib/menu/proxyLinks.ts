/** The proxy's page index and data index, on the same origin as the page that serves the client. */
export function proxyLinks(location: Pick<Location, "origin">): { pages: string; data: string } {
  return {
    pages: new URL("/", location.origin).href,
    data: new URL("/data/", location.origin).href,
  };
}
