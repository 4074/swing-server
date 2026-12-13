import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type os from 'node:os'
import { getLocalNetworkIPs, isWildcardHost } from './network'

function makeInfo(
  overrides: Partial<os.NetworkInterfaceInfoIPv4>
): os.NetworkInterfaceInfoIPv4 {
  return {
    address: '192.168.1.10',
    netmask: '255.255.255.0',
    family: 'IPv4',
    mac: '00:00:00:00:00:00',
    internal: false,
    cidr: '192.168.1.10/24',
    ...overrides,
  }
}

describe('network helpers', () => {
  it('returns non-internal IPv4 addresses with primary LAN interfaces first', () => {
    const ips = getLocalNetworkIPs({
      lo0: [makeInfo({ address: '127.0.0.1', internal: true })],
      en5: [makeInfo({ address: '169.254.173.151' })],
      utun0: [makeInfo({ address: '10.8.0.2' })],
      en0: [
        {
          address: 'fe80::1',
          netmask: 'ffff:ffff:ffff:ffff::',
          family: 'IPv6',
          mac: '00:00:00:00:00:00',
          internal: false,
          cidr: 'fe80::1/64',
          scopeid: 4,
        },
        makeInfo({ address: '192.168.1.25' }),
      ],
    })

    assert.deepEqual(ips, ['192.168.1.25', '10.8.0.2'])
  })

  it('detects wildcard bind hosts', () => {
    assert.equal(isWildcardHost('0.0.0.0'), true)
    assert.equal(isWildcardHost('::'), true)
    assert.equal(isWildcardHost(''), true)
    assert.equal(isWildcardHost('127.0.0.1'), false)
  })
})
