import {
    Alert,
    Badge,
    Box,
    Button,
    Card,
    Code,
    CopyButton,
    Group,
    Loader,
    Modal,
    Stack,
    Text,
    Title
} from '@mantine/core'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCheck, TbCopy, TbDownload, TbQrcode } from 'react-icons/tb'
import { renderSVG } from 'uqr'

import { TAwgClientConfig, TAwgUserAccess } from '@shared/api/awg-contract'
import { useGetAwgUserLink } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { AwgIcon } from '@shared/ui/logos'

import { downloadTextFile } from './awg-utils'

interface IProps {
    onClose: () => void
    user: TAwgUserAccess
}

/** The user's own client configs: vpn:// for AmneziaVPN and a .conf per location. */
export function AwgUserConfigsModal(props: IProps) {
    const { onClose, user } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { data, error, isLoading } = useGetAwgUserLink({
        route: { userId: String(user.userId) }
    })

    return (
        <Modal
            centered
            fullScreen={isMobile}
            onClose={onClose}
            opened
            size="lg"
            title={
                <Group gap="xs">
                    <AwgIcon size={20} />
                    <Title order={4}>
                        {t('awg.page.component.configs-title', { username: user.username })}
                    </Title>
                </Group>
            }
        >
            <Stack gap="sm">
                <Alert color="orange" icon={<TbAlertTriangle size={18} />} variant="light">
                    <Text size="sm">{t('awg.page.component.configs-secret-warning')}</Text>
                </Alert>
                {isLoading && <Loader mx="auto" size="sm" />}
                {error && (
                    <Text c="red" size="sm">
                        {error instanceof Error ? error.message : String(error)}
                    </Text>
                )}
                {data && data.configs.length === 0 && (
                    <Text c="dimmed" size="sm">
                        {t('awg.page.component.configs-empty')}
                    </Text>
                )}
                {data?.configs.map((config) => (
                    <AwgConfigItem config={config} key={`${config.hostUuid}|${config.nodeUuid}`} />
                ))}
            </Stack>
        </Modal>
    )
}

function AwgConfigItem(props: { config: TAwgClientConfig }) {
    const { config } = props
    const { t } = useTranslation()
    const [showQr, setShowQr] = useState(false)
    const qr = useMemo(() => {
        if (!showQr) return null
        try {
            return renderSVG(config.vpn, { ecc: 'L', border: 2 })
        } catch {
            return ''
        }
    }, [config.vpn, showQr])

    return (
        <Card padding="sm" radius="md" withBorder>
            <Stack gap="xs">
                <Group justify="space-between" wrap="nowrap">
                    <Stack gap={0} miw={0}>
                        <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                            {config.remark}
                        </Text>
                        <Text
                            c="dimmed"
                            ff="monospace"
                            size="xs"
                            style={{ overflowWrap: 'anywhere' }}
                        >
                            {config.endpoint}
                        </Text>
                    </Stack>
                    <Badge color="gray" variant="light">
                        {config.hostUuid
                            ? t('awg.page.component.config-from-host')
                            : t('awg.page.component.config-from-node')}
                    </Badge>
                </Group>
                <Code block style={{ maxHeight: 72, overflow: 'hidden', overflowWrap: 'anywhere' }}>
                    {`${config.vpn.slice(0, 96)}…`}
                </Code>
                <Group gap="xs">
                    <CopyButton value={config.vpn}>
                        {({ copied, copy }) => (
                            <Button
                                color={copied ? 'teal' : undefined}
                                leftSection={copied ? <TbCheck size={14} /> : <TbCopy size={14} />}
                                onClick={copy}
                                size="xs"
                                variant="light"
                            >
                                {t('awg.page.component.copy-vpn-link')}
                            </Button>
                        )}
                    </CopyButton>
                    <Button
                        leftSection={<TbDownload size={14} />}
                        onClick={() => downloadTextFile(config.filename, config.conf)}
                        size="xs"
                        variant="light"
                    >
                        {t('awg.page.component.download-conf')}
                    </Button>
                    <Button
                        leftSection={<TbQrcode size={14} />}
                        onClick={() => setShowQr((value) => !value)}
                        size="xs"
                        variant="subtle"
                    >
                        {t('awg.page.component.qr-code')}
                    </Button>
                </Group>
                {showQr &&
                    (qr ? (
                        <Box
                            bg="white"
                            dangerouslySetInnerHTML={{ __html: qr }}
                            maw={280}
                            mx="auto"
                            p={4}
                            style={{ borderRadius: 8 }}
                            w="100%"
                        />
                    ) : (
                        <Text c="dimmed" size="xs">
                            {t('awg.page.component.qr-too-long')}
                        </Text>
                    ))}
            </Stack>
        </Card>
    )
}
