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
  Hover a box to see the full room number and name.
- A box is filled by terrain, with the colour the proxy sends for that terrain. A room with no known
  colour is dark grey.
- A line joins two rooms. A short orange dashed line is an exit you have not explored. A short blue
  line, or a blue dot when the exit has no compass direction, leaves the map.
- A blue triangle marks an exit up or down; an orange one is an unexplored up or down exit.
- A dashed border marks a room you cannot portal to, and a red border one you cannot recall from.
  Only the level you are on is drawn.

## I want to see more rooms

Make the window bigger: it shows as many rooms as fit around your character. How many rooms the proxy
sends is its `localdepth` setting.

## I want the map on its own screen

Use the window's **M** menu, then **Layer**, then **Pop out**; see [Pop out windows](pop-out-windows.md).
