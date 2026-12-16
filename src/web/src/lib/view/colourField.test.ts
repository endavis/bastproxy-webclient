import { describe, expect, it } from "vitest";

import { xtermColour } from "../terminal/palette";
import {
  basicCode,
  COLOUR_LETTERS,
  COLOUR_NAMES,
  colourIndex,
  colourName,
  gridCode,
  swatch,
} from "./colourField";
import { pickText } from "./contrast";

describe("colourField", () => {
  it("lists the 16 basic colours in palette order with a name each", () => {
    expect(COLOUR_LETTERS).toBe("krgybmcwDRGYBMCW");
    expect(COLOUR_NAMES).toHaveLength(16);
    expect(COLOUR_NAMES[0]).toBe("Black");
    expect(COLOUR_NAMES[8]).toBe("Grey");
    expect(COLOUR_NAMES[9]).toBe("Bright red");
    expect(COLOUR_NAMES[15]).toBe("Bright white");
    expect(basicCode(0)).toBe("@k");
    expect(basicCode(8)).toBe("@D");
    expect(basicCode(15)).toBe("@W");
  });

  it("writes a grid code as @x and three digits", () => {
    expect(gridCode(0)).toBe("@x000");
    expect(gridCode(7)).toBe("@x007");
    expect(gridCode(196)).toBe("@x196");
    expect(gridCode(255)).toBe("@x255");
  });

  it("reads the palette index of a code, and nothing from a code core refuses", () => {
    expect(colourIndex("@k")).toBe(0);
    expect(colourIndex("@D")).toBe(8);
    expect(colourIndex("@R")).toBe(9);
    expect(colourIndex("@x000")).toBe(0);
    expect(colourIndex("@x255")).toBe(255);
    for (const bad of ["", "@K", "@x1", "@x256", "@z12", "r", "@rr", "@x196 "]) {
      expect(colourIndex(bad)).toBeNull();
    }
  });

  it("names a basic colour, a grid colour, and an invalid code as empty", () => {
    expect(colourName("@R")).toBe("Bright red");
    expect(colourName("@D")).toBe("Grey");
    expect(colourName("@x196")).toBe("Colour 196");
    expect(colourName("@x007")).toBe("Colour 7");
    expect(colourName("nope")).toBe("");
  });

  it("gives a swatch the palette colour and a readable text colour", () => {
    expect(swatch("@R")).toEqual({ background: xtermColour(9), color: pickText(xtermColour(9)) });
    expect(swatch("@x016").background).toBe(xtermColour(16));
    expect(swatch("@k").color).toBe("#ffffff");
    expect(swatch("@W").color).toBe("#000000");
  });
});
