import { describe, expect, it } from "vitest";
import { failureText } from "@/lib/failure-text";

const looping = new Error("outer");
looping.cause = new Error("inner", { cause: looping });

describe("failureText", () => {
  it.each<[string, unknown, string]>([
    ["an error with no cause by its message alone", new Error("Failed query: INSERT"), "Failed query: INSERT"],
    [
      "an error's cause by its message",
      new Error("Failed query: INSERT", { cause: new Error("database or disk is full") }),
      "Failed query: INSERT (cause: database or disk is full)",
    ],
    [
      "each cause in a chain, in turn",
      new Error("setup", { cause: new Error("Failed query: INSERT", { cause: new Error("disk I/O error") }) }),
      "setup (cause: Failed query: INSERT; its cause: disk I/O error)",
    ],
    ["a cause that is not an error as text", new Error("setup", { cause: 42 }), "setup (cause: 42)"],
    ["a chain that loops back, each error once", looping, "outer (cause: inner)"],
  ])("gives %s", (_, error, expected) => {
    expect(failureText(error)).toBe(expected);
  });
});
