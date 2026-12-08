import { describe, expect, it } from "vitest";

import { xtermColour } from "../terminal/palette";
import { codeColour, nearestCode } from "./colourCode";

describe("codeColour", () => {
  it("maps a letter to colours 0 to 7, upper case to 8 to 15", () => {
    expect(codeColour("@k")).toBe(xtermColour(0));
    expect(codeColour("@w")).toBe(xtermColour(7));
    expect(codeColour("@R")).toBe(xtermColour(9));
    expect(codeColour("@W")).toBe(xtermColour(15));
  });

  it("maps @x and @z numbers to the xterm palette", () => {
    expect(codeColour("@x196")).toBe(xtermColour(196));
    expect(codeColour("@z5")).toBe(xtermColour(5));
    expect(codeColour(" @x255 ")).toBe(xtermColour(255));
  });

  it("gives null for anything that is not one code", () => {
    for (const text of ["", "k", "@", "@q", "@x", "@x256", "@x1234", "@k@r", "#112233", "@xab"]) {
      expect(codeColour(text)).toBeNull();
    }
  });
});

describe("nearestCode", () => {
  it("gives the letter code of an exact base colour", () => {
    expect(nearestCode(xtermColour(0))).toBe("@k");
    expect(nearestCode(xtermColour(2))).toBe("@g");
    expect(nearestCode(xtermColour(9))).toBe("@R");
    expect(nearestCode(xtermColour(15))).toBe("@W");
  });

  it("gives an @x code for a colour only the 256 palette has", () => {
    expect(nearestCode(xtermColour(208))).toBe("@x208");
    expect(nearestCode(xtermColour(240))).toBe("@x240");
  });

  it("picks the nearest entry for a colour off the palette", () => {
    expect(nearestCode("#fe0101")).toBe("@R");
  });

  it("round-trips: the code of a colour maps back to that colour", () => {
    for (const hex of ["#112233", "#abcdef", "#ff8800"]) {
      const code = nearestCode(hex);
      expect(codeColour(code)).not.toBeNull();
      expect(nearestCode(codeColour(code) ?? "")).toBe(code);
    }
  });
});
