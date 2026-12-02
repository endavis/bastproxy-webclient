import { readable } from "svelte/store";

/**
 * The current time in milliseconds, updated every second. It is one interval for the whole page,
 * shared by every subscriber, and it runs only while something is subscribed.
 */
export const clock = readable(Date.now(), (set) => {
  set(Date.now());
  const timer = setInterval(() => {
    set(Date.now());
  }, 1000);
  return () => {
    clearInterval(timer);
  };
});
