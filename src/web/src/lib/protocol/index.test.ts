import { describe, expect, it } from "vitest";

import * as protocol from "./index";

describe("the protocol client entry point", () => {
  it("exports the factory, the error class and the URL helper", () => {
    expect(typeof protocol.createConnection).toBe("function");
    expect(typeof protocol.socketUrl).toBe("function");
    expect(new protocol.CallError("timeout", "x")).toBeInstanceOf(Error);
  });
});
