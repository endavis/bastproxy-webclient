import { describe, expect, it } from "vitest";

import { clientVersion, isDevVersion } from "./version";

describe("clientVersion", () => {
  it("is a non-empty string, dev when the build was not given a version", () => {
    expect(clientVersion).toBe("dev");
  });
});

describe("isDevVersion", () => {
  it.each([
    "1.2.4.dev3",
    "1.2.4.dev3+gabc1234",
    "0.0.1.dev12+g0123456789.d20261205",
    "1.2.3+local",
    "1.0-dev",
    "1.0DEV2",
  ])("is true for %s", (version) => {
    expect(isDevVersion(version)).toBe(true);
  });

  it.each(["1.2.3", "1.0rc1", "1.0.post1", "devtools-1.0", "1.2.3+"])(
    "is false for %s",
    (version) => {
      expect(isDevVersion(version)).toBe(false);
    },
  );
});
