---
title: Map window
description: Watch the rooms around your character on a live map in the web client, and click a room to go there or right-click it for room actions
audience:
  - users
tags:
  - usage
  - web
  - windows
  - mapper
---

# Map window

The **Local Map** window draws the rooms around your character and follows the character as it
moves. It needs the proxy's mapper plugin, which offers the data (topic `client.mapper.local`). It
sits in the same **Windows** group as the other data windows, such as the ASCII **Map** window of the
Aardwolf plugin. Click a room to go there, and right-click one for a menu of room actions.

## I want to see where I am

1. Open **Window > Windows > Local Map** and check **Enable**.
2. The window draws the room you are in as a box with a white border, in the middle, and the rooms
   around it. Walk, and the map moves to keep your room in the middle.

Nothing is drawn until the mapper knows your room. The window then shows the usual waiting note, or
closes if it was set to hide when empty.

## I want to read the map

- A box is a room. Its number is inside it, the markers below that, and its name under the box.
- A box is filled by terrain, with the colour the proxy sends for that terrain. A room with no known
  colour is dark grey. A room of a kind the game names has its own fill instead: shop (orange),
  healer and trainer (yellow-green), questor (sky blue), bank (gold), guild (magenta) and safe
  (light blue).
- A line joins two rooms. A short orange dashed line is an exit you have not explored. A short blue
  line, or a blue dot when the exit has no compass direction, leaves the map.
- A blue triangle marks an exit up or down; an orange one is an unexplored up or down exit.
- A dashed border marks a room you cannot portal to. Only the level you are on is drawn.

The rest needs a proxy that sends the area, note, kind and exit details (a current one does). With an
older proxy the window shows the simpler map described above, and the only difference is that a room
you cannot recall from has a purple border.

### Frames around a room

A room's border shows the first of these that applies, and what the border does not show becomes an
outline around the box, from the inside out:

| Border | Means |
| :--- | :--- |
| White, thick | The room you are in |
| Orange | A room with an unexplored exit |
| Red, thick | A PK room (the item `pk` in its `details` list, for example `details: pk,safe`) |
| Purple | A room you cannot recall from |
| Grey | Any other room |

So you standing in a PK room has a white border with a red outline around it, and a PK room with a
note has a red border with a green outline. Outlines come in this order, from the box outwards: PK
(red, thick), no recall (purple) and note (green). Red on a room only means PK; a room you cannot
recall from is purple. With an older proxy no outline is purple.

### Exits

- A grey line is an exit between two rooms. A compass exit is a line only to the room exactly one
  cell away in its direction. Exits without a compass direction (such as `enter portal`) are lines
  to wherever the room is drawn.
- A red line is an exit you cannot use now (for example a level lock you have not reached). Red here
  means "you cannot go this way now", not "this exit has a lock": an exit with a requirement you meet
  is drawn as any other.
- An arrowhead at a room's edge is a one-way exit: there is no way back. When the two directions
  differ, the line is two halves, each coloured for the room it touches.
- A thick line joins two rooms you were in during the last 3 minutes. It thins by itself as time
  passes.
- A grey dashed stub is a compass exit the layout does not fit: it leads to a room that is not
  exactly one cell away in that direction (even one further along the same direction with empty
  cells between), or to the room itself. Hover the room to see where its exits lead. A stub is red
  when the exit is locked and has an arrowhead when it is one way. A proxy that does not send the
  area keeps drawing such exits as plain lines.

### Areas, names and hover

- A room with rounded corners is outside your current area, so the end of the area shows.
- The strip at the top of the window gives your room's name, its area and its number.
- Hover a room to see a tooltip with its number, name, area, terrain, kind, exits (with locks and
  one-way marks), flags, markers, details and note. The tooltip is the browser's own, so it works in a
  popped-out tab too. A screen reader gets a list of the rooms in the window.

### What the recent line does not know

- Only rooms you were in while the window was open count: close the window, walk and open it again, and
  those steps are not thick.
- A popped-out tab keeps its own history, starting empty.
- A room counts as visited from the moment you enter it until 3 minutes after you leave it.

## I want to go to a room

Click the room. The proxy starts the mapper's `goto` to it and the window shows the proxy's reply on
a line at its bottom edge, such as `going to 1234`. The line stays until your next action; the **x**
beside it clears it.

- A click on the room you are in goes there too.
- A press that moves more than a few pixels is a drag, not a click, and so is a press that ends on
  another room. The second click of a double click does nothing.
- Clicking while a room menu is open only closes the menu.
- The keyboard goes back to the input line after a click, so you can type a command at once.

## I want to stop the run

Hold **Ctrl** and click anywhere on the map, on a room or on empty space. The proxy stops the run in
progress and the window shows what it stopped. On macOS Ctrl+click works the same. **Stop** in the
room menu does the same.

## I want to use the room menu

Right-click a room (or, on a touch screen, press and hold on it). The menu opens at the pointer for
that room, and keeps that room even if the map changes while it is open. Arrow keys, **Home**, **End**,
**Enter** and **Escape** work as in the other menus.

| Entry | What it does |
| :--- | :--- |
| **Go here** | Starts the mapper's `goto` to the room, like a click |
| **Walk here** | Starts `walkto`, which walks the path to the room |
| **Stop** | Stops the run in progress |
| **Room details...** | Opens a window with what the mapper stores for the room: its exits, flags and other fields |
| **Edit note...** | Opens the room's note for editing; see below |

A right-click on empty space keeps your browser's own menu.

## I want to read a room's details

Choose **Room details...** from the room menu. The window lists every stored field of the room that
has a value, as plain text. **Close**, the **x**, **Escape** and a click outside close it.

## I want to edit a room's note

1. Choose **Edit note...** from the room menu.
2. The window reads the current note first. The field and **Save** stay off until it has, so a note
   you cannot see is never overwritten. If the read fails the window says why and **Save** stays off.
3. Change the text (up to 2000 characters, spaces and line breaks kept) and choose **Save**. An empty
   text removes the note.

If the save fails, the window stays open with what you typed and shows the proxy's message.

## I want to use the map from the keyboard

The map is one tab stop. Tab to it, then:

| Key | What it does |
| :--- | :--- |
| Arrow keys | Move a cursor (a dashed outline) to the nearest drawn room in that direction; rooms outside the drawn area are skipped |
| **Home** | Puts the cursor back on your room |
| **Enter** | Goes to the room under the cursor |
| **Menu** key or **Shift+F10** | Opens the room menu for the room under the cursor |
| A letter, digit or other character | Moves to the input line and types it there |

A screen reader announces the room the cursor moves to. After you close a menu or window you opened
with the keyboard, the focus comes back to the map.

## I want to use the map on a touch screen

Tap a room to go there. Press and hold a room for half a second to open its menu; the tap that ends
the press does not also go to the room. A press that moves more than about 10 pixels is a drag.
There is no Ctrl+click on a touch screen; use **Stop** in the room menu.

## I want to know why the map does not react

- **A view-only session only draws the map.** A session logged in with the view password has no tab
  stop, no click action and no menu. If the session becomes view-only while a menu or window is
  open, they close.
- **A proxy that is too old** answers a request it does not know with "The proxy does not support
  this request." The window shows that on its message line and nothing else changes.
- **Any other failure** shows the proxy's own message, for example that the room is unknown.

## I want to see more rooms

Make the window bigger: it shows as many rooms as fit around your character. How many rooms the proxy
sends is its `localdepth` setting.

## I want the map on its own screen

Use the window's **M** menu, then **Layer**, then **Pop out**; see [Pop out windows](pop-out-windows.md).
