import { BlockList, isIPv4, isIPv6 } from "node:net";

const NON_PUBLIC_IPV4_RANGES: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

const NON_PUBLIC_IPV6_RANGES: [string, number][] = [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
];

const IPV4_MAPPED_PREFIX = "::ffff:";

const nonPublicRanges = new BlockList();
for (const [network, prefix] of NON_PUBLIC_IPV4_RANGES) {
  nonPublicRanges.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of NON_PUBLIC_IPV6_RANGES) {
  nonPublicRanges.addSubnet(network, prefix, "ipv6");
}

function embeddedIpv4(address: string): string | null {
  const lower = address.toLowerCase();
  if (!lower.startsWith(IPV4_MAPPED_PREFIX)) return null;
  const candidate = lower.slice(IPV4_MAPPED_PREFIX.length);
  return isIPv4(candidate) ? candidate : null;
}

export function isPublicAddress(address: string): boolean {
  if (isIPv4(address)) return !nonPublicRanges.check(address, "ipv4");
  if (!isIPv6(address)) return false;
  const mapped = embeddedIpv4(address);
  if (mapped !== null) return isPublicAddress(mapped);
  if (address.toLowerCase().startsWith(IPV4_MAPPED_PREFIX)) return false;
  return !nonPublicRanges.check(address, "ipv6");
}
