---
title: Map window
description: Watch the rooms around your character on a live map in the web client, and click a room to go there or right-click it for room actions, and edit rooms and exits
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
Aardwolf plugin. Click a room to go there, and right-click one for a menu of room actions, including fixing exits, deleting an exit or a room, and the actions game plugins add.

## I want to see where I am

1. Open **Window > Windows > Local Map** and check **Enable**.
2. The window draws the room you are in as a box with a white border, in the middle, and the rooms
   around it. Walk, and the map moves to keep your room in the middle, unless you have moved the map
   yourself (see [I want to move the map](#i-want-to-move-the-map)).

Nothing is drawn while the mapper does not know your room, for example before you log in or after the
MUD connection drops. The window stays open with a waiting note, and the map comes back by itself.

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
- A click or right-click on a room's outline (the PK, no-recall or note ring) counts as one on the room.
- A press that moves more than a few pixels is a drag, not a click, and so is a press that ends on
  another room. The second click of a double click does nothing.
- Clicking while a room menu is open only closes the menu.
- A click still goes to the room you click after you have zoomed or moved the map.
- The keyboard goes back to the input line after a click, so you can type a command at once.

## I want to stop the run

Hold **Ctrl** and click anywhere on the map, on a room or on empty space. The proxy stops the run in
progress and the window shows what it stopped. Ctrl with a press that moves the map only moves it and
does not stop the run. On macOS Ctrl+click works the same. **Stop** in the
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
| **Change exit destination** | Pick an exit, then type the room number it leads to |
| **Rename custom exit** | Pick an exit with a name other than a plain direction, then type the new name |
| **Ignore exit mismatches here** | Ticked when the mapper ignores exit mismatches in this room; choosing it flips that |
| **Delete exit** | Pick an exit to delete; it goes at once, with no question |
| **Delete room...** | Deletes the room after you confirm; see below |

The entries from **Change exit destination** down, and any entries from game plugins, appear only when
the proxy supports them; see "why entries may be missing" below.

A right-click on empty space keeps your browser's own menu, except when you have moved the map: it
then opens a menu with **Center Map** (see [I want to centre the map again](#i-want-to-centre-the-map-again)).
**Center Map** is not in the room menu.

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

## I want to correct an exit

1. Right-click the room and choose **Change exit destination**. Each exit is listed as the
   direction, then an arrow and where it leads, or `unexplored`.
2. Pick the exit. The box starts with the number of the room it leads to now (empty for an unexplored
   exit); type the number of the room it should lead to and choose **Change**.

To rename an exit that has a custom name (one that is not `n`, `s`, `e`, `w`, `u`, `d`, the diagonals
or their long forms), choose **Rename custom exit**, pick it, type the new name and choose **Rename**.
The entry is missing when the room has no such exit.

**Ignore exit mismatches here** turns the mapper's check of this room's exits off, or back on. A tick
shows it is off for the room.

If the proxy refuses, the window stays open with what you typed and shows the proxy's message.

## I want to delete an exit or a room

- **Delete exit** lists the room's exits. Choosing one deletes it at once, with no confirmation, and
  the message line says what the proxy did.
- **Delete room...** asks first. The window names the room number and name, and the focus starts on
  **Cancel**, so Enter does not delete. **Cancel**, **Escape**, the **x** and a click outside send
  nothing. **Delete room** sends the request, and the message line then names the backup the proxy
  made. If the proxy could not make the backup it refuses and
  says so in the window; nothing is deleted.

## I want to run a game plugin's action

Game plugins can add actions for a room. They are listed in the room menu after the built-in entries,
under the label the plugin gave them (cut to 60 characters; two actions with the same label get the
action's name or a number added).

- An action with no questions runs at once.
- Otherwise a window asks for what the action needs: an exit, a whole number, some text or a tick box.
  A whole number must lie within the limits the plugin states, or the window says so and sends
  nothing. Fields the plugin did not mark as required may stay empty and are then not sent.
- The window starts with the room's current values. When it asks for an exit, choosing another exit
  fills the other fields with that exit's values.
- If the plugin refuses, the window stays open, keeps what you typed and shows its message. The
  message line shows the result of a success.

## I want to know why entries are missing

The edit entries and the plugin actions come from the proxy. The window asks for them each time you
open the menu, and adds them only if the proxy answers. They are missing when:

- the proxy is too old to know the request, or the session is view-only. The menu then has only the
  move and look entries, and no error is shown;
- the request failed for another reason, such as a timeout. The window shows the proxy's message, and
  you can open the menu again to retry;
- the room has no exits: the exit entries, and actions that ask for an exit, are greyed out;
- there is no custom exit: **Rename custom exit** is not listed.

## I want to zoom the map

- **Wheel:** turn the mouse wheel over the map. Each notch of an ordinary wheel is one step, from 6 steps
  out to 11 steps in. A trackpad or a fine wheel sends many small turns for one swipe; they add up,
  so the map zooms one step for each notch's worth of swipe. The map scales around your room, so your room stays where it is on the screen. The wheel does
  not scroll the window or the page while the pointer is over the map. **Ctrl** with the wheel stays
  the browser's own zoom.
- **Buttons:** **Zoom in** and **Zoom out** sit in the top right corner of the map. They show while
  the pointer is over the map or the keyboard focus is in it, and always on a touch screen. While
  they are not shown, Tab and a screen reader still reach them, and a click goes through them to the
  map.
- **Keys:** with the map focused, **Page Up** zooms in and **Page Down** zooms out.
- **Touch:** put two fingers on the map and move them together or apart (pinch).

The whole drawing scales. When the map is zoomed out far, the room numbers and names are left out,
because they would be too small to read; the shapes and the lines stay. The heading strip at the top
and the message line at the bottom do not scale.

The zoom is kept when you reload the page, and it is saved in a layout with the window's other
options (see [Basics](basics.md)). The window keeps one zoom, whichever area is drawn. A popped-out
tab uses the same zoom and changes it for the main page too. A view-only session can zoom and move the
map like any other.

## I want to move the map

- **Mouse:** press on the map and drag. The press must move more than 4 pixels to count as a drag; a
  shorter press is a click on a room. A drag sends nothing to the proxy. Use the left button.
- **Touch:** drag with one finger; the finger must move about 10 pixels first. A press and hold still
  opens the room menu.
- **Keys:** with the map focused, **Shift** with an arrow key pans the map. The plain arrow keys still
  move the cursor between rooms.

You cannot move the map out of sight: at least one whole room always stays in view, also after you
zoom, resize the window, move your character or the map has fewer rooms. When the cursor (arrow
keys or **Home**) moves to a room that is out of view, the map moves to show it.

While the map is moved, it keeps the offset when your character moves one room: the map shifts by one
room. The move is not kept when you reload the page or pop the window out, and it is not saved in a
layout; only the zoom is.

## I want to centre the map again

The map comes back to your room by itself, with a short glide, in these cases:

- A run starts, from anywhere: a click on a room, **Enter** on the cursor, **Go here** or **Walk here**
  in this window, a mapper command you type in the input line, a run another client started, a run a
  plugin started, and the game's own run when the game plugin reports it. It works the same for a
  Map window that is popped out into its own tab and for a view-only session. It needs a proxy whose
  core lists the topic `client.mapper.run` ([bastproxy #1224](https://github.com/endavis/bastproxy/issues/1224)).
- The character moves to another area.
- No room is in view any more after an update, a zoom or a resize.

With an older proxy, only the runs **this window** started bring the map back: a click on a room,
**Enter** on the cursor, **Go here** or **Walk here**, once the proxy accepted the request. A refused
request, **Stop** and the edit entries do not bring it back. For the other runs, use **Center Map**.

A run that started while you were disconnected, or while the Map window was closed, does not bring the
map back. You can always use **Center Map**:

- **Center Map** button on the map, shown only while the map is moved.
- **Center Map** in the menu of a right-click on empty map, also only while the map is moved.

**Center Map** puts your room in the middle at once, and keeps the zoom. If your system asks for
reduced motion, the glide is replaced by a jump.

## I want to use the map from the keyboard

The map is one tab stop, and the **Zoom in**, **Zoom out** and **Center Map** buttons on it are
their own tab stops. The zoom buttons show when the focus comes to them. Tab to the map, then:

| Key | What it does |
| :--- | :--- |
| Arrow keys | Move a cursor (a yellow dashed outline) to the nearest drawn room in that direction; rooms outside the drawn area are skipped |
| **Home** | Puts the cursor back on your room |
| **Enter** | Goes to the room under the cursor |
| **Menu** key or **Shift+F10** | Opens the room menu for the room under the cursor |
| **Shift** with an arrow key | Moves the map; see [I want to move the map](#i-want-to-move-the-map) |
| **Page Up**, **Page Down** | Zoom in, zoom out |
| A letter, digit or other character | Moves to the input line and types it there |

A screen reader announces the number and name of the room the cursor moves to; **Room details...** has the rest. After you close a menu or window you opened
with the keyboard, the focus comes back to the map.

## I want to use the map on a touch screen

Tap a room to go there. Press and hold a room for half a second to open its menu; the tap that ends
the press does not also go to the room. A press that moves more than about 10 pixels is a drag, and
a drag with one finger moves the map; two fingers zoom it.
There is no Ctrl+click on a touch screen; use **Stop** in the room menu.

## I want to know why the map does not react

- **A view-only session only draws the map, zooms it and moves it.** A session logged in with the
  view password has no cursor, no click action and no room menu, but it has the zoom and centre buttons,
  the wheel, the drag and the pinch. If the session becomes view-only while a menu or window is
  open, they close.
- **A proxy that is too old** answers a request it does not know with "The proxy does not support
  this request." The window shows that on its message line and nothing else changes.
- **Any other failure** shows the proxy's own message, for example that the room is unknown.

## I want to see more rooms

Make the window bigger: it shows as many rooms as fit around your character. How many rooms the proxy
sends is its `localdepth` setting.

## I want the map on its own screen

Use the window's **M** menu, then **Layer**, then **Pop out**; see [Pop out windows](pop-out-windows.md).
