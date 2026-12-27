import { expect, it } from "vitest";
import { SIGNED_IN_HOME } from "@/lib/navigation";

it("opens the form workspace after sign-in, not the public welcome page", () => {
  expect(SIGNED_IN_HOME).toBe("/formulaire");
});