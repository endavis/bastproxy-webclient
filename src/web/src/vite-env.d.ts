/// <reference types="svelte" />
/// <reference types="vite/client" />

declare const __CLIENT_VERSION__: string;

// aria-description (ARIA 1.3) is not in Svelte's element types yet; links and menu items use it
// for their command line without changing the accessible name.
declare namespace svelteHTML {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the type parameter must match
  interface HTMLAttributes<T> {
    "aria-description"?: string | undefined | null;
  }
}
