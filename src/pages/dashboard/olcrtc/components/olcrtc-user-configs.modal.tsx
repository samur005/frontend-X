import {
    Alert,
    Badge,
    Box,
    Button,
    Card,
    Code,
    CopyButton,
    Group,
    Modal,
    Stack,
    Text
} from '@mantine/core'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbCheck, TbCopy, TbQrcode } from 'react-icons/tb'
import { renderSVG } from 'uqr'

import { useGetOlcrtcUserLinks } from '@shared/api/hooks'
import {
    OLCRTC_PROVIDER_LABELS,
    TOlcrtcProvider,
    TOlcrtcUser,
    TOlcrtcUserLink
} from '@shared/api/olcrtc-contract'
import { useIsMobile } from '@shared/hooks'

interface IProps {
    onClose: () => void
    user: TOlcrtcUser
}

export function OlcrtcUserConfigsModal(props: IProps) {
    const { onClose, user } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { data, error, isLoading } = useGetOlcrtcUserLinks({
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
                <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                    {t('olcrtc.page.configs-title', { username: user.username })}
                </Text>
            }
        >
            <Stack gap="sm">
                {isLoading && <Text size="sm">{t('olcrtc.page.loading-configs')}</Text>}
                {error && (
                    <Alert color="red">
                        <Text size="sm">{t('olcrtc.page.configs-error')}</Text>
                    </Alert>
                )}
                {data && data.links.length === 0 && (
                    <Text c="dimmed" size="sm">
                        {t('olcrtc.page.configs-empty')}
                    </Text>
                )}
                {data?.links.map((link) => (
                    <OlcrtcLinkItem key={`${link.serverUuid}|${link.hostUuid}`} link={link} />
                ))}
                {data && data.links.length > 0 && (
                    <Stack gap={4}>
                        <Group justify="space-between">
                            <Text fw={600} size="sm">
                                {t('olcrtc.page.subscription')}
                            </Text>
                            <CopyButton value={data.subscription}>
                                {({ copied, copy }) => (
                                    <Button
                                        color={copied ? 'teal' : undefined}
                                        leftSection={
                                            copied ? <TbCheck size={14} /> : <TbCopy size={14} />
                                        }
                                        onClick={copy}
                                        size="xs"
                                        variant="subtle"
                                    >
                                        {t('olcrtc.page.copy-all')}
                                    </Button>
                                )}
                            </CopyButton>
                        </Group>
                        <Code
                            block
                            style={{
                                maxHeight: 160,
                                overflow: 'auto',
                                overflowWrap: 'anywhere',
                                whiteSpace: 'pre-wrap'
                            }}
                        >
                            {data.subscription}
                        </Code>
                    </Stack>
                )}
            </Stack>
        </Modal>
    )
}

function OlcrtcLinkItem(props: { link: TOlcrtcUserLink }) {
    const { link } = props
    const { t } = useTranslation()
    const [showQr, setShowQr] = useState(false)
    const qr = useMemo(() => {
        if (!showQr) return null
        try {
            return renderSVG(link.uri, { ecc: 'L', border: 2 })
        } catch {
            return ''
        }
    }, [link.uri, showQr])

    const providerLabel = OLCRTC_PROVIDER_LABELS[link.provider as TOlcrtcProvider] ?? link.provider

    return (
        <Card padding="sm" radius="md" withBorder>
            <Stack gap="xs">
                <Group justify="space-between" wrap="nowrap">
                    <Stack gap={0} miw={0}>
                        <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                            {link.remark}
                        </Text>
                        <Text
                            c="dimmed"
                            ff="monospace"
                            size="xs"
                            style={{ overflowWrap: 'anywhere' }}
                        >
                            {link.roomId || t('olcrtc.page.room-pending')}
                        </Text>
                    </Stack>
                    <Group gap={4} wrap="nowrap">
                        <Badge size="sm" variant="light">
                            {providerLabel}
                        </Badge>
                        <Badge color="gray" size="sm" variant="light">
                            {link.transport}
                        </Badge>
                    </Group>
                </Group>
                <Code block style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
                    {link.uri}
                </Code>
                <Group gap="xs">
                    <CopyButton value={link.uri}>
                        {({ copied, copy }) => (
                            <Button
                                color={copied ? 'teal' : undefined}
                                leftSection={copied ? <TbCheck size={14} /> : <TbCopy size={14} />}
                                onClick={copy}
                                size="xs"
                                variant="light"
                            >
                                {t('olcrtc.page.copy-link')}
                            </Button>
                        )}
                    </CopyButton>
                    <Button
                        leftSection={<TbQrcode size={14} />}
                        onClick={() => setShowQr((value) => !value)}
                        size="xs"
                        variant="subtle"
                    >
                        {t('olcrtc.page.qr-code')}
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
                            {t('olcrtc.page.qr-too-long')}
                        </Text>
                    ))}
            </Stack>
        </Card>
    )
}
