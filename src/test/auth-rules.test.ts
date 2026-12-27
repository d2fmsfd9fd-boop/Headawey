import { describe, expect, it } from "vitest";

import { validateEmail, validateName, validatePassword } from "@/lib/auth-rules";

describe("account creation rules", () => {
  it("rejects passwords shorter than 8 characters", () => {
    expect(validatePassword("1234567")).not.toBeNull();
    expect(validatePassword("12345678")).toBeNull();
  });

  it("requires a real-looking email", () => {
    expect(validateEmail("bader")).not.toBeNull();
    expect(validateEmail("bader@example.com")).toBeNull();
  });

  it("requires a name", () => {
    expect(validateName("   ")).not.toBeNull();
    expect(validateName("Bader")).toBeNull();
  });
});
