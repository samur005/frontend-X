import { deepEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'

import { nodesWithResourcesResponseSchema } from './node-resources.ts'

const iso = '2026-01-01T00:00:00.000Z'
const stats = { memoryFree: 64, memoryUsed: 64, uptime: 100, loadAvg: [0, 0, 0], interface: null }
const info = {
    arch: 'amd64',
    cpus: 2,
    cpuModel: 'Example CPU',
    memoryTotal: 128,
    hostname: 'example',
    platform: 'linux',
    release: '6.12',
    type: 'Linux',
    version: '6.12',
    networkInterfaces: []
}
const node = {
    uuid: 'b6e03662-e8a9-4ebe-9f4e-6b5588068f09',
    id: 1,
    name: 'Example',
    address: 'example.invalid',
    port: 2222,
    proxyUrl: null,
    isConnected: true,
    isDisabled: false,
    isConnecting: false,
    lastStatusChange: null,
    lastStatusMessage: null,
    isTrafficTrackingActive: false,
    trafficResetDay: null,
    trafficLimitBytes: null,
    trafficUsedBytes: null,
    notifyPercent: null,
    viewPosition: 0,
    countryCode: 'NL',
    consumptionMultiplier: 1,
    nodeConsumptionMultiplier: 1,
    tags: [],
    integrationUuids: [],
    ips: [],
    createdAt: iso,
    updatedAt: iso,
    configProfile: { activeConfigProfileUuid: null, activeInbounds: [] },
    providerUuid: null,
    provider: null,
    activePluginUuid: null,
    system: { info, stats },
    versions: null,
    xrayUptime: 100,
    usersOnline: 0,
    note: null
}

test('old and offline node payloads remain readable', () => {
    const { response } = nodesWithResourcesResponseSchema.parse({
        response: [node, { ...node, system: null }]
    })
    equal(response[0]?.system?.stats.resources, undefined)
    equal(response[0]?.system?.info.cpuModel, 'Example CPU')
    equal(response[1]?.system, null)
})

test('resources survive actual list parsing, including zero swap', () => {
    const resources = {
        cpuSpeedMHz: 2400,
        ram: { used: 64, total: 128 },
        disk: { used: 20, total: 100 },
        swap: { used: 0, total: 0 },
        osName: 'Example Linux'
    }
    const { response } = nodesWithResourcesResponseSchema.parse({
        response: [{ ...node, system: { info, stats: { ...stats, resources } } }]
    })
    deepEqual(response[0]?.system?.stats.resources, resources)
})

test('bad optional fields are ignored individually without hiding the node', () => {
    const resources = {
        cpuSpeedMHz: 0,
        disk: { used: 100, total: 20 },
        swap: { used: 0, total: 10 }
    }
    const { response } = nodesWithResourcesResponseSchema.parse({
        response: [{ ...node, system: { info, stats: { ...stats, resources } } }]
    })
    equal(response[0]?.system?.stats.resources?.cpuSpeedMHz, undefined)
    equal(response[0]?.system?.stats.resources?.disk, undefined)
    deepEqual(response[0]?.system?.stats.resources?.swap, { used: 0, total: 10 })
})
