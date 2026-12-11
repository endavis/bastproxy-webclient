import { mount } from "svelte";

import App from "./App.svelte";
import { checkSession, createConnection, socketUrl } from "./lib/protocol";
import { openPopoutChannel } from "./lib/popout/channel";
import PoppedWindow from "./lib/popout/PoppedWindow.svelte";
import { parsePopoutTarget } from "./lib/popout/target";
import { browserStorage } from "./lib/windows/storage";

const target = document.getElementById("app");

if (!target) {
  throw new Error("The page has no #app element to mount the web client into.");
}

const connection = createConnection({
  url: socketUrl(window.location),
  checkSession: () => checkSession(),
});
const channel = openPopoutChannel();
// A page opened with ?window=<topic> or ?plugin=<id> shows only that window.
const popped = parsePopoutTarget(window.location.search);
const app =
  popped === null
    ? mount(App, { target, props: { connection, popout: channel } })
    : mount(PoppedWindow, {
        target,
        props: {
          connection,
          target: popped,
          storage: browserStorage(),
          channel,
          closeTab: () => {
            window.close();
          },
        },
      });

export default app;
