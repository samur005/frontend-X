import {
    Alert,
    Badge,
    Box,
    Button,
    CopyButton,
    Group,
    Modal,
    Stack,
    Text,
    ThemeIcon
} from '@mantine/core'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbAlertTriangle, TbCheck, TbCopy, TbDownload, TbQrcode } from 'react-icons/tb'
import { renderSVG } from 'uqr'

import { TAwgClientConfig } from '@shared/api/awg-contract'
import { useIsMobile } from '@shared/hooks'
import { LoaderModalShared } from '@shared/ui/loader-modal'
import { AwgIcon } from '@shared/ui/logos'
import { SectionCardRoot } from '@shared/ui/section-card/section-card.root'
import { SectionCardSection } from '@shared/ui/section-card/section-card.section'
import { downloadTextFile } from '@shared/utils/download-text-file'

interface IProps {
    configs: TAwgClientConfig[]
    error: boolean
    isLoading: boolean
}

/**
 * AWG profiles in Connection keys: QR of the .conf (WireGuard/AWG scanners)
 * and a .conf download. Data comes from GET /api/awg/users/:userId/link,
 * the same buildUserConfigs path as subscriptions.
 */
export function ConnectionKeysAwgSection(props: IProps) {
    const { configs, error, isLoading } = props
    const { t } = useTranslation()

    if (isLoading) {
        return <LoaderModalShared mih="120px" />
    }

    if (error) {
        return (
            <Alert color="red" variant="light">
                <Text size="sm">{t('connection-keys-drawer.widget.awg-error')}</Text>
            </Alert>
        )
    }

    if (!configs.length) {
        return null
    }

    return (
        <SectionCardRoot gap="sm">
            <SectionCardSection>
                <Group gap="xs">
                    <ThemeIcon color="orange" size="sm" variant="light">
                        <AwgIcon size={14} />
                    </ThemeIcon>
                    <Text c="orange" fw={500} size="sm">
                        {t('connection-keys-drawer.widget.awg-section')}
                    </Text>
                    <Badge color="orange" size="sm" variant="light">
                        {configs.length}
                    </Badge>
                </Group>
            </SectionCardSection>
            <Alert color="orange" icon={<TbAlertTriangle size={16} />} py="xs" variant="light">
                <Text size="xs">{t('awg.page.component.configs-secret-warning')}</Text>
            </Alert>
            <Stack gap="sm">
                {configs.map((config) => (
                    <AwgConnectionKeyItem
                        config={config}
                        key={`${config.hostUuid}|${config.nodeUuid}`}
                    />
                ))}
            </Stack>
        </SectionCardRoot>
    )
}

function AwgConnectionKeyItem(props: { config: TAwgClientConfig }) {
    const { config } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const [qrOpened, setQrOpened] = useState(false)

    return (
        <Stack gap="xs">
            <Stack gap={2} miw={0}>
                <Text fw={600} size="sm" style={{ overflowWrap: 'anywhere' }}>
                    {config.remark}
                </Text>
                {config.endpoint ? (
                    <Text c="dimmed" ff="monospace" size="xs" style={{ overflowWrap: 'anywhere' }}>
                        {config.endpoint}
                    </Text>
                ) : null}
            </Stack>
            <Group gap="xs" wrap="wrap">
                <Button
                    leftSection={<TbQrcode size={14} />}
                    onClick={() => setQrOpened(true)}
                    size="xs"
                    variant="light"
                >
                    {t('connection-keys-drawer.widget.show-qr')}
                </Button>
                <Button
                    leftSection={<TbDownload size={14} />}
                    onClick={() => downloadTextFile(config.filename, config.conf)}
                    size="xs"
                    variant="light"
                >
                    {t('awg.page.component.download-conf')}
                </Button>
            </Group>
            <AwgConfQrModal
                config={config}
                fullScreen={isMobile}
                onClose={() => setQrOpened(false)}
                opened={qrOpened}
            />
        </Stack>
    )
}

function AwgConfQrModal(props: {
    config: TAwgClientConfig
    fullScreen: boolean
    onClose: () => void
    opened: boolean
}) {
    const { config, fullScreen, onClose, opened } = props
    const { t } = useTranslation()
    const qr = useMemo(() => {
        if (!opened) return null
        try {
            // Level L + quiet zone: a typical AWG .conf is ~300–500 bytes and
            // scans cleanly at ~280px. vpn:// is not used here — WireGuard
            // clients import the INI body.
            const svg = renderSVG(config.conf, { ecc: 'L', border: 4 })
            return svg.replace('<svg ', '<svg width="100%" height="100%" ')
        } catch {
            return ''
        }
    }, [config.conf, opened])

    return (
        <Modal
            centered
            fullScreen={fullScreen}
            onClose={onClose}
            opened={opened}
            size="sm"
            title={
                <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                    {config.remark}
                </Text>
            }
        >
            <Stack gap="md">
                {qr ? (
                    <Box
                        bg="white"
                        dangerouslySetInnerHTML={{ __html: qr }}
                        maw={300}
                        miw={0}
                        mx="auto"
                        p={8}
                        style={{ borderRadius: 8, lineHeight: 0 }}
                        w="100%"
                    />
                ) : (
                    <Text c="dimmed" size="sm" ta="center">
                        {t('connection-keys-drawer.widget.awg-qr-too-long')}
                    </Text>
                )}
                <Group gap="xs" grow preventGrowOverflow={false} wrap="wrap">
                    <Button
                        leftSection={<TbDownload size={16} />}
                        onClick={() => downloadTextFile(config.filename, config.conf)}
                        size="sm"
                        variant="light"
                    >
                        {t('awg.page.component.download-conf')}
                    </Button>
                    <CopyButton timeout={2000} value={config.conf}>
                        {({ copied, copy }) => (
                            <Button
                                color={copied ? 'teal' : undefined}
                                leftSection={copied ? <TbCheck size={16} /> : <TbCopy size={16} />}
                                onClick={copy}
                                size="sm"
                                variant="light"
                            >
                                {t('connection-keys-drawer.widget.copy-conf')}
                            </Button>
                        )}
                    </CopyButton>
                </Group>
            </Stack>
        </Modal>
    )
}
