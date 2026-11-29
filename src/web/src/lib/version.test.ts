import { describe, expect, it } from "vitest";

import { clientVersion } from "./version";

describe("clientVersion", () => {
  it("is a non-empty string, dev when the build was not given a version", () => {
    expect(clientVersion).toBe("dev");
  });
});
