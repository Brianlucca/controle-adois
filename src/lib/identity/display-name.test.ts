import { describe, expect, it } from "vitest";
import { formatPersonDisplayName, getPersonFirstName } from "./display-name";

describe("person display names", () => {
  it("keeps a real profile name and exposes its first name", () => {
    expect(formatPersonDisplayName("Larissa Silva")).toBe("Larissa Silva");
    expect(getPersonFirstName("Larissa Silva")).toBe("Larissa");
  });

  it("turns email fallbacks into readable labels without exposing the address", () => {
    expect(formatPersonDisplayName("larissa.silva.3005@email.com")).toBe(
      "Larissa Silva",
    );
    expect(getPersonFirstName("brian_lucca@email.com")).toBe("Brian");
  });

  it("uses a safe fallback when no identity is available", () => {
    expect(formatPersonDisplayName("", "Seu par")).toBe("Seu par");
  });
});
