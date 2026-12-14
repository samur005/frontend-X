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
import { TbAlertTriangle, TbCheck, TbCopy, TbQrcode } from 'react-icons/tb'
import { renderSVG } from 'uqr'

import { TAnytlsUser, TAnytlsUserLink } from '@shared/api/anytls-contract'
import { useGetAnytlsUserLink } from '@shared/api/hooks'
import { useIsMobile } from '@shared/hooks'
import { AnytlsIcon } from '@shared/ui/logos'

interface IProps {
    onClose: () => void
    user: TAnytlsUser
}

/** The user's own anytls:// links, one per AnyTLS host (or server) they can see. */
export function AnytlsUserLinksModal(props: IProps) {
    const { onClose, user } = props
    const { t } = useTranslation()
    const isMobile = useIsMobile()
    const { data, error, isLoading } = useGetAnytlsUserLink({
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
                    <AnytlsIcon size={20} />
                    <Title order={4}>
                        {t('anytls.page.component.links-title', { username: user.username })}
                    </Title>
                </Group>
            }
        >
            <Stack gap="sm">
                <Alert color="orange" icon={<TbAlertTriangle size={18} />} variant="light">
                    <Text size="sm">{t('anytls.page.component.links-secret-warning')}</Text>
                </Alert>
                {isLoading && <Loader mx="auto" size="sm" />}
                {error && (
                    <Text c="red" size="sm">
                        {error instanceof Error ? error.message : String(error)}
                    </Text>
                )}
                {data && data.links.length === 0 && (
                    <Text c="dimmed" size="sm">
                        {t('anytls.page.component.links-empty')}
                    </Text>
                )}
                {data?.links.map((link) => (
                    <AnytlsLinkItem key={link.uri} link={link} />
                ))}
            </Stack>
        </Modal>
    )
}

function AnytlsLinkItem(props: { link: TAnytlsUserLink }) {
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

    return (
        <Card padding="sm" radius="md" withBorder>
            <Stack gap="xs">
                <Group justify="space-between" wrap="nowrap">
                    <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
                        {link.remark}
                    </Text>
                    <Badge color="gray" ff="monospace" variant="light">
                        {link.server}:{link.port}
                    </Badge>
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
                                {t('anytls.page.component.copy-link')}
                            </Button>
                        )}
                    </CopyButton>
                    <Button
                        leftSection={<TbQrcode size={14} />}
                        onClick={() => setShowQr((value) => !value)}
                        size="xs"
                        variant="subtle"
                    >
                        {t('anytls.page.component.qr-code')}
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
                            {t('anytls.page.component.qr-too-long')}
                        </Text>
                    ))}
            </Stack>
        </Card>
    )
}
