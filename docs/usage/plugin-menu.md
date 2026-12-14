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
3. The header shows the plugin's name, version and purpose. The **Settings** tab lists the settings,
   the **Commands** tab the commands grouped by their group, and the **Help** tab the plugin's help
   text with its headings, lists and code laid out.

Choosing a plugin whose window is already open brings that window to the front.

## I want to find a setting or a command

Type in the **Filter** field at the top of the Settings or Commands tab. Only the entries whose name
or help contain every word you typed stay in the list. The filter works in a view-only session too.

## I want to change a setting

1. Open the plugin's window and stay on **Settings**. Each setting is one row: its name and type, the
   field, and its help in smaller text.
2. For a true or false setting, tick or untick the box. The change is sent at once.
3. For a number or text setting, type the new value and press **Enter**, or click out of the field.
   A check mark flashes beside the field when the proxy took it. **Escape** puts the old value back.
4. The window shows the proxy's answer under the setting for a moment, with the check mark, and
   then fades it out. If the proxy refuses the value, its
   message shows in red under the setting and what you typed stays; fix it and press Enter again.
   The same refused text is not sent twice.

A colour setting has a text field for the colour code (such as `@R` or `@x208`) and a colour picker
beside it. The picker works in the proxy's palette: the colour you pick is turned into the nearest
colour code before it is sent, so the proxy may show a slightly different colour than the one picked.

The proxy checks a value the way the `set` command does, so the message is the one the command
would print. A change made by another client, or with the `set` command, shows in the window by
itself. A setting that has a fixed set of values shows a text field, because the proxy does not send
those values yet; type one of them.

## I want the original value back

A setting that differs from its default is marked **modified**, with a coloured bar at its left and
its default beside it. Press **Restore** on that row. A setting that already has its default has no
Restore button.

To put every changed setting back, press **Restore all defaults** at the top of the tab and answer
**Yes** to the question. Settings that are read-only or secret are left alone. If the proxy refuses
one, the window says which and stops.

## Settings that cannot be changed here

- A setting marked `readonly` is shown greyed out.
- A list or table value is shown as text. Change it with the `set` command; it can still be restored.
- A secret setting shows "not viewable": the proxy never sends its value, so the window cannot show
  or change it.
- A view-only session can read everything but every control that changes something is disabled.

## I want to run a command

Open the **Commands** tab. Each command has a small form with a field for every argument. A field
marked with a red `*` is required; an argument with a fixed set of choices is a drop-down; an option
that is only on or off (such as `--loud`) is a tick box. For an argument that takes several values,
separate them with spaces. A value with a space in it is quoted for you.

- **Run** sends the command as if you had typed it and pressed Enter. It is disabled until every
  required field has a value. Its reply shows in the main output.
- **Help**, under each command, opens (it starts closed) to show the command's full help: its
  description and, for each argument, its name, options, help, whether it is required, its default
  and its choices. You never need to tick a help box and press Run to read it.
- **Insert** puts the command, with what you filled in, in the input line without sending it, so you
  can change it first. It works in a view-only session, where the input line itself is disabled.

## I want to reload or unload a plugin

The header has **Reload** when the plugin can be reloaded and **Unload** when it can be unloaded;
neither is shown for a plugin that cannot. Reload sends `#bp.core.pluginm.reload <plugin>` at once.
Unload asks first (**Yes** or **No**), then sends `#bp.core.pluginm.unload <plugin>`. Both are
disabled in a view-only session.

While the client is not connected to the proxy (for example while it reconnects), Run, Reload and
Unload do not send anything and are not queued. The window says "Not sent: the connection is not
open." in the link result under the output. Run it again once the status bar shows Connected.

## I want to see the extra tabs a plugin has

A proxy that supports it adds read-only tabs after **Help**, such as an **API** tab that lists the
plugin's functions. They are drawn the way a view window is: tables, text and links. A link in one
runs its command, as a link in a view window does, and the result shows under the tab; press **×**
or send a command to clear it. A view-only session gets the proxy's refusal for a link that changes
something. The tabs update when the plugin's data changes and go away when it unloads. They have no
filter field. A proxy that sends no extra tabs shows only Settings, Commands and Help.

## I want a plugin's window on its own screen

Open the window's **M** menu, then **Layer**, then **Pop out**. The plugin's window opens in a new browser tab and leaves the main page; the **Plugins** menu shows the plugin as "(popped out)" until you choose that entry, which brings it back and closes the tab. See [Pop out windows](pop-out-windows.md).

## When a plugin is unloaded

The window stays open and says "This plugin is not loaded." When the plugin is loaded again, the
window fetches it again and shows its settings.

See [Web client](../development/web-client.md#plugin-menu) for how the menu is built.
