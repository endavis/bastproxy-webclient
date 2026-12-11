---
title: Pop out windows
description: Put a web client window on its own browser tab, such as on a second monitor, and bring it back
audience:
  - users
tags:
  - usage
  - web
  - windows
---

# Pop out windows

Any window in the web client, a data window or a plugin's window, can be shown in its own browser
tab. Drag that tab to another monitor and the window follows the proxy there, while the main page keeps
the output and the input line.

## I want to put a window on my second monitor

1. Open the window from **Window > Windows** (or the plugin from **Plugins**).
2. Open the window's own **M** menu, then **Layer**, then **Pop out**.
3. A new tab opens and shows only that window, filling the page. The main page hides the window.
4. Drag the tab out of the browser window and onto the other monitor.

The tab uses the same login as the main page and has its own connection to the proxy, so it updates
live and its links and commands work as they do in the main page. It has no output panel, input line or
menu bar. The window's menu still has **Appearance** (font, colours, transparency); a change there
is saved by the main page, so it is kept the next time the window opens.

If the browser asks to allow pop-ups for the page, allow them and choose **Pop out** again. Until you
do, the client shows "The browser blocked the new tab" and leaves the window where it is.

## I want to bring a window back

Any of these brings the window back to the main page and closes its tab:

- In the tab, choose **M**, **Layer**, **Return to main page**, or click the **×** button (its label is
  "Return ... to the main page").
- In the main page, choose **Window > Windows**. A popped-out window is listed as "(popped out)"; choose
  that entry. A popped-out plugin is listed the same way under **Plugins**.
- Close the tab. A few seconds later the main page notices that the tab no longer answers and shows
  the window again, at its old place.

## What happens when I reload the main page

The window stays hidden while its tab is open, so it is never shown twice. If the tab has gone, the
window comes back after a few seconds.

Loading a saved layout does not open tabs, because a browser only allows a tab from a click. A window
the layout marks as popped out stays hidden for a few seconds and then comes back to the main
page, unless its tab is already open.

## What to know

- The tab and the main page must be on the same address, as when you open them from the same
  bookmark, so the tab shares the login.
- If your login has expired when the tab loads, the proxy sends you to the login page and then to the
  main page, not to the tab. Log in, then choose **Pop out** again. If it expires while the tab is open, the
  "Login expired" dialog's link brings you back to the same window.
- If two tabs of the main page are open on the same browser, both react to the tab; use one main page at a time.
- A view-only session shows the window in its tab, and the proxy refuses what a window would change,
  as it does in the main page.

See [Web client](../development/web-client.md#pop-out-windows) for how it is built.
