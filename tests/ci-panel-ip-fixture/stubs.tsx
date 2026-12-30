import { useState } from 'react'
import type { ReactNode } from 'react'

const fixtures = [
    { uuid: 'fixture-direct', name: 'Fixture direct', address: '203.0.113.11', port: 23456,
      isConnected: false, isConnecting: false, isDisabled: false, proxyUrl: null },
    { uuid: 'fixture-proxy', name: 'Fixture proxy', address: 'proxy.example.test', port: 2222,
      isConnected: true, isConnecting: false, isDisabled: false, proxyUrl: 'fixture-only-redacted' }
]
export let refreshes = 0
export function useGetNodes() {
    const [data, setData] = useState(fixtures)
    const [dataUpdatedAt, setDataUpdatedAt] = useState(Date.now())
    return {
        data, dataUpdatedAt, isFetching: false, isError: false, isPending: false,
        refetch: async () => {
            refreshes++
            setData(previous => previous.map(node => ({ ...node, isConnected: true })))
            setDataUpdatedAt(Date.now())
        }
    }
}
export function useGetNode() { return { data: undefined, isPending: false, isError: false } }
export function useTranslation() { return { t: (key: string) => key === 'constants.advanced-tools' ? 'Дополнительно' : key, i18n: { language: 'ru', resolvedLanguage: 'ru' } } }
export function Page({ children }: { children: ReactNode }) { return <main style={{ padding: 12 }}>{children}</main> }
export function PageHeaderShared({ title }: { title: string }) { return <h1>{title}</h1> }
export function showModal() { throw new Error('Unrelated write action invoked') }
const Stub = () => null
export const BridgeWizardFeature = Stub
export const NodeInstallWizardFeature = Stub
export const NodePluginsShortcutFeature = Stub
export const SelfStealSitesFeature = Stub
export const SshEnrollmentFeature = Stub
export const WarpNativePanel = Stub
export const SubscriptionAdvancedFeature = Stub
export const TunnelsFeature = Stub
export const ClientAutoBalancerWidget = Stub
