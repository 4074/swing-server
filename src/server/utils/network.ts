import os from 'node:os'

const PREFERRED_INTERFACE = /^(en|eth|wlan|wi-fi)/i

/**
 * Return non-internal IPv4 addresses on this machine, prioritizing primary LAN
 * interfaces (e.g. `en0`, `eth0`, `wlan0`) and deduplicating entries.
 */
export function getLocalNetworkIPs(
  interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]> = os.networkInterfaces()
): string[] {
  const entries: Array<{ name: string; address: string }> = []

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue
    for (const info of list) {
      const isIPv4 = info.family === 'IPv4' || (info.family as unknown) === 4
      if (!isIPv4 || info.internal || !info.address) continue
      if (info.address.startsWith('169.254.')) continue
      entries.push({ name, address: info.address })
    }
  }

  entries.sort((a, b) => {
    const aPreferred = PREFERRED_INTERFACE.test(a.name) ? 0 : 1
    const bPreferred = PREFERRED_INTERFACE.test(b.name) ? 0 : 1
    if (aPreferred !== bPreferred) return aPreferred - bPreferred
    return a.name.localeCompare(b.name)
  })

  return Array.from(new Set(entries.map((entry) => entry.address)))
}

export function isWildcardHost(hostname: string): boolean {
  const normalized = hostname.trim()
  return normalized === '' || normalized === '0.0.0.0' || normalized === '::'
}
