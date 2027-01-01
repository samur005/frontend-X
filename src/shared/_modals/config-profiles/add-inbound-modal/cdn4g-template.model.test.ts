import assert from 'node:assert/strict'
import test from 'node:test'

import {
    buildCdn4gPlanPayload,
    CDN4G_DEFAULT_PATH,
    CDN4G_DEFAULT_PORT,
    isValidCdnDomain,
    parseCdn4gCatalog,
    validateCdn4gForm
} from './cdn4g-template.model'

const BASE_VALUES = {
    nodeUuid: '842ad0f5-0f54-402b-b98e-d673b524cf90',
    profileUuid: 'befddf29-4402-49db-bc28-0c456b07cb2e',
    countryLabel: '🇫🇮 Финляндия',
    cdnDomain: 'top3761830152.mwscdn.ru',
    originPort: CDN4G_DEFAULT_PORT,
    path: CDN4G_DEFAULT_PATH,
    tag: '',
    remark: '',
    squadUuids: ['85d0d66c-4976-4cd9-b308-9387c2d73b38']
}

test('validates CDN domains strictly', () => {
    assert.equal(isValidCdnDomain('top3761830152.mwscdn.ru'), true)
    assert.equal(isValidCdnDomain('127.0.0.1'), false)
    assert.equal(isValidCdnDomain('bad.local'), false)
    assert.equal(isValidCdnDomain('not_a_domain'), false)
})

test('accepts valid form and builds normalized plan payload', () => {
    assert.deepEqual(validateCdn4gForm(BASE_VALUES), [])
    const payload = buildCdn4gPlanPayload({
        ...BASE_VALUES,
        cdnDomain: ' TOP3761830152.MWSCdn.ru ',
        tag: 'Finland-CDN-XHTTP'
    })
    assert.equal(payload.cdnDomain, 'top3761830152.mwscdn.ru')
    assert.equal(payload.originPort, 2053)
    assert.equal(payload.tag, 'Finland-CDN-XHTTP')
    assert.equal(payload.remark, undefined)
})

test('rejects bad port, path traversal, and empty squads', () => {
    const errs = validateCdn4gForm({
        ...BASE_VALUES,
        cdnDomain: '127.0.0.1',
        originPort: 80,
        path: '/static/../secret',
        squadUuids: []
    })
    assert.ok(errs.length >= 4)
})

test('parses catalog response safely', () => {
    const parsed = parseCdn4gCatalog({
        notice: 'Ресурс CDN создаётся вручную в консоли MWS CDN.',
        nodes: [
            {
                uuid: 'n1',
                name: 'Finland',
                address: '132.243.223.75',
                countryCode: 'FI',
                isConnected: true,
                isDisabled: false,
                profileUuid: 'p1',
                sshEnrolled: true
            }
        ],
        squads: [{ uuid: 's1', name: 'Default-Squad' }],
        pendingOperations: [],
        managedOperations: [
            {
                operationId: 'a'.repeat(32),
                remark: '🇫🇮 Финляндия 4G',
                tag: 'Finland-CDN-XHTTP',
                cdnDomain: 'top3761830152.mwscdn.ru',
                originPort: 2053,
                path: '/static/media/live/segment0.ts',
                nodeUuid: 'n1',
                nodeName: 'Finland',
                profileUuid: 'p1',
                hostUuid: 'h1',
                verificationStatus: 'origin_ok_cdn_unconfirmed',
                verificationWarning: 'Origin ok, CDN not confirmed'
            }
        ]
    })
    assert.equal(parsed.nodes.length, 1)
    assert.equal(parsed.managedOperations[0].verificationStatus, 'origin_ok_cdn_unconfirmed')
})