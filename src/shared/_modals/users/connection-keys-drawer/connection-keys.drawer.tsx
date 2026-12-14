import NiceModal, { useModal } from '@ebay/nice-modal-react'
import {
    ActionIcon,
    Badge,
    CopyButton,
    Drawer,
    Group,
    Stack,
    TextInput,
    ThemeIcon,
    Text,
    Box,
    Button
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { githubDarkTheme } from 'json-edit-react'
import { JsonEditor } from 'json-edit-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import {
    PiEyeSlashDuotone,
    PiWifiHighDuotone,
    PiLinkBreakDuotone,
    PiProhibitDuotone,
    PiCheck,
    PiCopy,
    PiEmptyDuotone,
    PiQrCodeDuotone
} from 'react-icons/pi'
import { TbJson } from 'react-icons/tb'

import { useNiceMantineModal } from '@shared/_modals/use-nice-modal'
import {
    useGetAnytlsUserLink,
    useGetAwgUserLink,
    useGetConnectionKeysByUserId,
    useGetMieruUserLink,
    useGetNaiveUserLink,
    useGetRawSubscription
} from '@shared/api/hooks'
import { EmptyPageLayout } from '@shared/ui/layouts/empty-page'
import { LoaderModalShared } from '@shared/ui/loader-modal'
import { AnytlsIcon, MieruIcon, NaiveIcon } from '@shared/ui/logos'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { QrCodeBuilder } from '@shared/ui/qr-code-builder'
import { SectionCardRoot } from '@shared/ui/section-card/section-card.root'
import { SectionCardSection } from '@shared/ui/section-card/section-card.section'

import { ConnectionKeysAwgSection } from './connection-keys-awg.section'

interface IProps {
    userId: number
    shortUuid: string
}

export const ConnectionKeysDrawer = NiceModal.create((props: IProps) => {
    const { userId, shortUuid } = props
    const { t } = useTranslation()

    const modal = useModal()
    const { modalProps } = useNiceMantineModal({
        modal,
        drawer: true
    })

    const { data: connectionKeys, isLoading } = useGetConnectionKeysByUserId({
        route: {
            userId: userId
        }
    })

    const { data: rawSubscription, isLoading: isRawSubscriptionLoading } = useGetRawSubscription({
        route: { shortUuid }
    })

    const {
        data: awgLink,
        error: awgError,
        isLoading: isAwgLoading
    } = useGetAwgUserLink({
        route: { userId: String(userId) }
    })
    const awgConfigs = awgLink?.configs ?? []

    // Remnawave-X: per-user anytls://, naive+https:// and mierus:// links (empty when no access).
    const { data: anytlsLink, isLoading: isAnytlsLoading } = useGetAnytlsUserLink({
        route: { userId: String(userId) }
    })
    const { data: naiveLink, isLoading: isNaiveLoading } = useGetNaiveUserLink({
        route: { userId: String(userId) }
    })
    const { data: mieruLink, isLoading: isMieruLoading } = useGetMieruUserLink({
        route: { userId: String(userId) }
    })
    const sidecarLinks = [
        {
            color: 'indigo',
            icon: <AnytlsIcon size={14} />,
            label: t('constants.anytls'),
            uris: (anytlsLink?.links ?? []).map((link) => link.uri)
        },
        {
            color: 'cyan',
            icon: <NaiveIcon size={14} />,
            label: t('constants.naive'),
            uris: (naiveLink?.links ?? []).map((link) => link.uri)
        },
        {
            color: 'lime',
            icon: <MieruIcon size={14} />,
            label: t('constants.mieru'),
            uris: (mieruLink?.links ?? []).map((link) => link.uri)
        }
    ]
    const isSidecarLoading = isAnytlsLoading || isNaiveLoading || isMieruLoading
    const hasSidecarLinks = sidecarLinks.some((item) => item.uris.length > 0)

    const renderQrCode = (link: string, remark: string) => {
        modals.open({
            centered: true,
            size: 'auto',
            title: (
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={PiQrCodeDuotone}
                    iconVariant="soft"
                    title={remark}
                />
            ),
            children: <QrCodeBuilder data={link} title={remark} />
        })
    }

    const renderLinkItem = (link: string) => {
        const encodedName = link.split('#').at(-1) || 'Host'
        const name = decodeURIComponent(encodedName)

        return (
            <TextInput
                key={link}
                label={name}
                leftSection={
                    <CopyButton timeout={2000} value={link}>
                        {({ copied, copy }) => (
                            <ActionIcon
                                color={copied ? 'teal' : 'gray'}
                                onClick={copy}
                                variant="subtle"
                            >
                                {copied ? <PiCheck size="16px" /> : <PiCopy size="16px" />}
                            </ActionIcon>
                        )}
                    </CopyButton>
                }
                readOnly
                rightSection={
                    <ActionIcon onClick={() => renderQrCode(link, name)} variant="subtle">
                        <PiQrCodeDuotone size="16px" />
                    </ActionIcon>
                }
                value={link}
            />
        )
    }

    const renderSection = (keys: string[], label: string, icon: React.ReactNode, color: string) => {
        if (!keys.length) return null

        return (
            <SectionCardRoot gap="sm">
                <SectionCardSection>
                    <Group gap="xs">
                        <ThemeIcon color={color} size="sm" variant="light">
                            {icon}
                        </ThemeIcon>
                        <Text c={color} fw={500} size="sm">
                            {label}
                        </Text>
                        <Badge color={color} size="sm" variant="light">
                            {keys.length}
                        </Badge>
                    </Group>
                </SectionCardSection>
                {keys.map(renderLinkItem)}
            </SectionCardRoot>
        )
    }

    const renderLinks = () => {
        const hasNoXrayKeys =
            !connectionKeys?.enabledKeys.length &&
            !connectionKeys?.disabledKeys.length &&
            !connectionKeys?.hiddenKeys.length
        const hasNoKeys =
            hasNoXrayKeys &&
            !isAwgLoading &&
            awgConfigs.length === 0 &&
            !awgError &&
            !isSidecarLoading &&
            !hasSidecarLinks

        return (
            <Stack gap="md">
                <ConnectionKeysAwgSection
                    configs={awgConfigs}
                    error={Boolean(awgError)}
                    isLoading={isAwgLoading}
                />
                {sidecarLinks.map((item) => (
                    <Fragment key={item.label}>
                        {renderSection(item.uris, item.label, item.icon, item.color)}
                    </Fragment>
                ))}
                {hasNoXrayKeys ? (
                    hasNoKeys && connectionKeys ? (
                        <EmptyPageLayout icon={<PiEmptyDuotone size="3rem" />} />
                    ) : null
                ) : (
                    <>
                        {renderSection(
                            connectionKeys?.enabledKeys ?? [],
                            t('connection-keys-drawer.widget.active'),
                            <PiWifiHighDuotone />,
                            'teal'
                        )}
                        {renderSection(
                            connectionKeys?.hiddenKeys ?? [],
                            t('connection-keys-drawer.widget.hidden'),
                            <PiEyeSlashDuotone />,
                            'gray'
                        )}
                        {renderSection(
                            connectionKeys?.disabledKeys ?? [],
                            t('connection-keys-drawer.widget.disabled'),
                            <PiProhibitDuotone />,
                            'orange'
                        )}
                    </>
                )}
            </Stack>
        )
    }

    const renderRawSubscription = () => {
        modals.open({
            centered: true,
            size: 'xl',
            title: (
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={TbJson}
                    iconVariant="soft"
                    title={t('connection-keys-drawer.widget.raw-subscription')}
                />
            ),
            children: (
                <Box>
                    <JsonEditor
                        collapse={({ path }) => {
                            if (path.length === 0) return false
                            if (path[0] !== 'resolvedProxyConfigs') return true
                            return path.length > 2
                        }}
                        data={JSON.parse(JSON.stringify(rawSubscription))}
                        indent={4}
                        keySort={([a], [b]) => {
                            if (a === 'resolvedProxyConfigs') return -1
                            if (b === 'resolvedProxyConfigs') return 1
                            return 0
                        }}
                        maxWidth="100%"
                        rootName=""
                        theme={githubDarkTheme}
                        viewOnly
                        jsonStringify={(data) => JSON.stringify(data)}
                    />
                </Box>
            )
        })
    }

    return (
        <Drawer
            {...modalProps}
            padding="lg"
            position="right"
            size="lg"
            title={
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={PiLinkBreakDuotone}
                    iconVariant="soft"
                    title={t('get-user-subscription-links.feature.connection-keys')}
                />
            }
        >
            <Stack>
                <Button
                    fullWidth
                    onClick={renderRawSubscription}
                    leftSection={<TbJson size="16px" />}
                    variant="soft"
                    loading={isRawSubscriptionLoading}
                >
                    {t('connection-keys-drawer.widget.raw-subscription')}
                </Button>
                {isLoading ? <LoaderModalShared mih="240px" /> : <Stack>{renderLinks()}</Stack>}
            </Stack>
        </Drawer>
    )
})
