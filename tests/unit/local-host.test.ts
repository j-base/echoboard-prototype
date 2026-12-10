import { describe, expect, it } from "vitest";
import { isLocalChange, isLocalHost, isLocalRequest, notLocalMessage } from "@/server/auth/local-host";

describe("isLocalHost", () => {
  it.each<[string | null | undefined, boolean]>([
    ["127.0.0.1:3000", true],
    ["localhost:3000", true],
    ["localhost", true],
    ["127.0.0.1", true],
    ["LOCALHOST:3000", true],
    ["rebound.example:3000", false],
    ["rebound.example", false],
    ["127.0.0.1.rebound.example", false],
    ["localhost.rebound.example:3000", false],
    ["localhost:3000.rebound.example", false],
    ["[::1]:3000", false],
    ["localhost:", false],
    ["localhost:3000:3000", false],
    ["", false],
    [null, false],
    [undefined, false],
  ])("answers %j with %s", (host, expected) => {
    expect(isLocalHost(host)).toBe(expected);
  });
});

describe("isLocalRequest", () => {
  it.each<[string, string | null, string | null, boolean]>([
    ["a local Host with no Origin, as a page load or a tool on this computer sends", "127.0.0.1:3000", null, true],
    ["a local Host with a page's Origin at 127.0.0.1", "127.0.0.1:3000", "http://127.0.0.1:3000", true],
    ["a local Host with a page's Origin at localhost", "localhost:3000", "http://localhost:3000", true],
    ["a local Host with a foreign Origin, as a passed-on action call has", "127.0.0.1:3000", "http://rebound.example:3000", false],
    ["a local Host with an Origin under a local-looking foreign name", "127.0.0.1:3000", "http://localhost.rebound.example:3000", false],
    ["a local Host with the opaque Origin null", "127.0.0.1:3000", "null", false],
    ["a local Host with an empty Origin", "127.0.0.1:3000", "", false],
    ["a local Host with an Origin that is not an address", "127.0.0.1:3000", "not an origin", false],
    ["a local Host with an Origin with no scheme", "127.0.0.1:3000", "localhost:3000", false],
    ["a foreign Host with a local Origin", "rebound.example:3000", "http://127.0.0.1:3000", false],
  ])("judges %s", (_, host, origin, expected) => {
    expect(isLocalRequest(host, origin)).toBe(expected);
  });
});

describe("isLocalChange", () => {
  it.each<[string, string, string | null | undefined, boolean]>([
    ["a local Host with a page's Origin at 127.0.0.1", "127.0.0.1:3000", "http://127.0.0.1:3000", true],
    ["a local Host with a page's Origin at localhost on another port", "localhost:3000", "http://localhost:4000", true],
    ["a local Host with no Origin, as only a tool sends a change", "127.0.0.1:3000", null, false],
    ["a local Host with the Origin left out", "127.0.0.1:3000", undefined, false],
    ["a local Host with a foreign Origin", "127.0.0.1:3000", "http://rebound.example:3000", false],
    ["a local Host with the opaque Origin null", "127.0.0.1:3000", "null", false],
    ["a local Host with an empty Origin", "127.0.0.1:3000", "", false],
    ["a local Host with an Origin that is not an address", "127.0.0.1:3000", "not an origin", false],
    ["a local Host with an Origin with no scheme", "127.0.0.1:3000", "localhost:3000", false],
    ["a foreign Host with a local Origin", "rebound.example:3000", "http://127.0.0.1:3000", false],
  ])("judges %s", (_, host, origin, expected) => {
    expect(isLocalChange(host, origin)).toBe(expected);
  });
});

describe("notLocalMessage", () => {
  it.each<[string | null, string]>([
    ["rebound.example:3100", "http://127.0.0.1:3100"],
    ["rebound.example", "http://127.0.0.1"],
    [null, "http://127.0.0.1"],
  ])("for %j names this computer's own address, %s, keeping the request's port", (host, address) => {
    expect(notLocalMessage(host)).toBe(
      `Echoboard answers only at its own address on this computer, such as ${address}.`,
    );
  });
});
