---
title: Map window
description: Watch the rooms around your character on a live map in the web client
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
Aardwolf plugin.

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

## I want to see more rooms

Make the window bigger: it shows as many rooms as fit around your character. How many rooms the proxy
sends is its `localdepth` setting.

## I want the map on its own screen

Use the window's **M** menu, then **Layer**, then **Pop out**; see [Pop out windows](pop-out-windows.md).
