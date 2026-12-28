import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
test('advanced subscription operations are allowlisted without any arbitrary command, path or URL action', () => {
    const known=['status','plan','apply','recover'].flatMap(action=>['subscriptionpage.'+action,'subscriptionrules.'+action])
    assert.deepEqual([...parseCapabilities({supportedActions:[...known,'subscriptionpage.exec','subscriptionrules.patchRaw','subscriptionpage.download','subscriptionpage.editFile']})],known)
})
