/** The web client's version: set by `doit web_build` from the VCS version, "dev" otherwise. */
export const clientVersion: string = __CLIENT_VERSION__;

/**
 * True for a development build: a PEP 440 `.dev` part (`1.2.4.dev3`) or a `+local` part
 * (`1.2.3+gabc1234`). Not for the web client's own version.
 */
export function isDevVersion(version: string): boolean {
  return /[\d._-]dev[._-]?\d*(?:\+|$)/i.test(version) || /\+[a-z0-9]/i.test(version);
}
