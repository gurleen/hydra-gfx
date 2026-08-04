import { networkInterfaces } from "node:os";

/** Non-loopback IPv4 addresses this machine can be reached at — surfaced in first-run UX (design doc §14). */
export function listLanAddresses(): string[] {
  const addrs: string[] = [];
  for (const ifaces of Object.values(networkInterfaces())) {
    for (const iface of ifaces ?? []) {
      if (iface.family === "IPv4" && !iface.internal) addrs.push(iface.address);
    }
  }
  return addrs;
}
