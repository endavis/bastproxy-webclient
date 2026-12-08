---
title: Plugin menu
description: Look at a plugin's settings, commands and help in the web client, and change a setting without typing a command
audience:
  - users
tags:
  - usage
  - web
  - plugins
  - settings
---

# Plugin menu

The **Plugins** menu in the web client's menu bar shows the plugins the proxy has loaded and lets you
read and change their settings. It needs a proxy that has the `plugins.web.plugins` plugin; without it
the menu is not shown.

## I want to see what a plugin does

1. Open **Plugins** and choose the package, such as `plugins.core`.
2. Choose the plugin. A window named after it opens, such as "Web plugin".
3. The **Settings** tab lists each setting with its type and help. The **Commands** tab lists the
   commands with their help and arguments. The **Help** tab shows the plugin's help text.

Choosing a plugin whose window is already open brings that window to the front.

## I want to change a setting

1. Open the plugin's window and stay on **Settings**.
2. For a true or false setting, tick or untick the box. The change is sent at once.
3. For a number or text setting, type the new value and press **Set** (or Enter).
4. The window shows the proxy's answer under the setting. If the proxy refuses the value, its
   message shows in red under the setting and the setting keeps its old value; fix the text and
   press **Set** again.

The proxy checks a value the way the `set` command does, so the message is the one the command
would print. A change made by another client, or with the `set` command, shows in the window by
itself.

## I want the original value back

Press **Restore default** next to the setting. The button is disabled while the setting already has
its default.

## Settings that cannot be changed here

- A setting marked `readonly` is shown greyed out.
- A list or table value is shown as text. Change it with the `set` command.
- A secret setting shows "not viewable": the proxy never sends its value, so the window cannot show
  or change it.
- A view-only session can read everything but every control is disabled.

## I want to run a command

Open the **Commands** tab. A command with no required argument has a **Run** button. Its reply shows
under the list; the next command you type clears it, or press the × beside it. A command that needs
an argument has no button: type it in the input line, using the command line the window shows.

## When a plugin is unloaded

The window stays open and says "This plugin is not loaded." When the plugin is loaded again, the
window fetches it again and shows its settings.

See [Web client](../development/web-client.md#plugin-menu) for how the menu is built.
