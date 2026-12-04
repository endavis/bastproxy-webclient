import { mount } from "svelte";

import App from "./App.svelte";
import { checkSession, createConnection, socketUrl } from "./lib/protocol";

const target = document.getElementById("app");

if (!target) {
  throw new Error("The page has no #app element to mount the web client into.");
}

const connection = createConnection({
  url: socketUrl(window.location),
  checkSession: () => checkSession(),
});
const app = mount(App, { target, props: { connection } });

export default app;
