import { describe, expect, it } from "vitest";
import { isPublicIpAddress } from "./link-metadata";

describe("isPublicIpAddress", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "192.168.1.1",
    "::1",
    "fd00:ec2::254",
    "fe80::1",
  ])("blocks private or local address %s", (address) => {
    expect(isPublicIpAddress(address)).toBe(false);
  });

  it.each(["1.1.1.1", "8.8.8.8", "2606:4700:4700::1111"])(
    "allows public address %s",
    (address) => {
      expect(isPublicIpAddress(address)).toBe(true);
    },
  );
});
