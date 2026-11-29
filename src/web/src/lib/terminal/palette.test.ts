import { describe, expect, it } from "vitest";

import coloursCss from "./colours.css?raw";
import { paletteCss, xtermColour } from "./palette";

describe("xtermColour", () => {
  it.each([
    [0, "#000000"],
    [1, "#cd0000"],
    [15, "#ffffff"],
    [16, "#000000"],
    [21, "#0000ff"],
    [196, "#ff0000"],
    [231, "#ffffff"],
    [232, "#080808"],
    [255, "#eeeeee"],
  ])("maps %i to %s", (index, colour) => {
    expect(xtermColour(index)).toBe(colour);
  });

  it.each([-1, 256, 1.5])("rejects %s", (index) => {
    expect(() => xtermColour(index)).toThrow(RangeError);
  });
});

describe("paletteCss", () => {
  it("has a foreground and a background rule for each of the 256 colours", () => {
    expect(paletteCss().match(/^\.(fg|bg)-\d+ /gm)).toHaveLength(512);
  });

  it("is what colours.css holds", () => {
    expect(coloursCss).toBe(paletteCss());
  });
});
