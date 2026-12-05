/** The web client's version: set by `doit web_build` from the VCS version, "dev" otherwise. */
export const clientVersion: string = __CLIENT_VERSION__;

/**
 * True for a development build: a PEP 440 `.dev` part (`1.2.4.dev3`) or a `+local` part
 * (`1.2.3+gabc1234`). Used for the proxy, the packages and the web client's own version; a
 * plain `dev` (an unversioned build or a test run) is not a PEP 440 version and is not tagged.
 */
export function isDevVersion(version: string): boolean {
  return /[\d._-]dev[._-]?\d*(?:\+|$)/i.test(version) || /\+[a-z0-9]/i.test(version);
}
