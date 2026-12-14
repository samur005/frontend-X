import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hostsSnapshot, linkedHosts } from './linked-inbound-hosts.ts'

const host = { uuid: 'h1', remark: 'First', address: 'example.com', port: 443 }
const makeLink = (configProfileUuid: string, configProfileInboundUuid: string) => ({
    configProfileUuid,
    configProfileInboundUuid
})

test('only matches selected inbound IDs belonging to the current profile', () => {
    const linked = linkedHosts(
        [
            { ...host, inbound: makeLink('profile', 'a') },
            { ...host, uuid: 'h2', inbound: makeLink('profile', 'b') },
            { ...host, uuid: 'h3', inbound: makeLink('other-profile', 'a') },
            { ...host, uuid: 'h4' }
        ],
        'profile',
        ['a']
    )
    assert.deepEqual(linked, [{ ...host, inboundUuid: 'a' }])
})

test('snapshot comparison ignores list order, but notices relinking, renaming or endpoint changes', () => {
    const first = { ...host, inboundUuid: 'a' }
    const second = { ...host, uuid: 'h2', inboundUuid: 'b' }
    assert.equal(hostsSnapshot([first, second]), hostsSnapshot([second, first]))
    for (const change of [{ inboundUuid: 'b' }, { remark: 'Renamed' }, { port: 444 }]) {
        assert.notEqual(hostsSnapshot([first]), hostsSnapshot([{ ...first, ...change }]))
    }
})
