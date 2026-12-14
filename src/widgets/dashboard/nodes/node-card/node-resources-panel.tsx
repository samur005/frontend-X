import { Box, Button, Collapse, Divider, Flex, Paper, Stack, Text } from '@mantine/core'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
    TbArrowsExchange,
    TbChevronDown,
    TbCpu,
    TbDatabase,
    TbDeviceSdCard,
    TbTerminal2
} from 'react-icons/tb'

import { NodeWithResources } from '@shared/api/nodes-contract/node-resources'
import { prettifyBytesUtil } from '@shared/utils/bytes'

const bytes = (value: number) => (value === 0 ? '0 B' : prettifyBytesUtil(value))

const usage = (value?: { used: number; total: number }) => {
    if (
        !value ||
        value.used < 0 ||
        value.total < value.used ||
        !Number.isFinite(value.total) ||
        !Number.isFinite(value.used)
    )
        return '—'
    return `${bytes(value.used)} / ${bytes(value.total)}`
}

export const NodeResourcesPanel = ({
    system,
    online
}: {
    system: NodeWithResources['system']
    online: boolean
}) => {
    const { t, i18n } = useTranslation()
    const contentId = useId()
    const [opened, setOpened] = useState(false)
    const details = online ? system : null
    const info = details?.info
    const stats = details?.stats
    const resources = stats?.resources
    const speed = resources?.cpuSpeedMHz
    const clock = speed
        ? `${new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 }).format(speed >= 1000 ? speed / 1000 : speed)} ${t(speed >= 1000 ? 'home.panel-host.ghz' : 'home.panel-host.mhz')}`
        : undefined
    const cpu = [info && info.cpus > 0 ? `${info.cpus} vCPU` : undefined, clock]
        .filter(Boolean)
        .join(' · ')
    const ram =
        resources?.ram ??
        (info && stats ? { total: info.memoryTotal, used: stats.memoryUsed } : undefined)
    const os = resources?.osName ?? [info?.type, info?.release].filter(Boolean).join(' ')
    const items = [
        { key: 'cpu', label: t('home.panel-host.cpu'), value: cpu || '—', Icon: TbCpu },
        { key: 'ram', label: t('home.panel-host.ram'), value: usage(ram), Icon: TbDeviceSdCard },
        {
            key: 'disk',
            label: t('node-resources.disk'),
            value: usage(resources?.disk),
            Icon: TbDatabase
        },
        {
            key: 'swap',
            label: t('home.panel-host.swap'),
            value: usage(resources?.swap),
            Icon: TbArrowsExchange
        },
        { key: 'os', label: t('node-resources.os'), value: os || '—', Icon: TbTerminal2 }
    ]

    return (
        <Box mt="xs" onClick={(event) => event.stopPropagation()}>
            <Button
                aria-controls={contentId}
                aria-expanded={opened}
                color="teal"
                fullWidth
                justify="space-between"
                leftSection={<TbCpu aria-hidden size={16} />}
                onClick={() => setOpened((value) => !value)}
                rightSection={
                    <TbChevronDown
                        aria-hidden
                        size={16}
                        style={{ transform: opened ? 'rotate(180deg)' : undefined }}
                    />
                }
                mih={40}
                size="compact-sm"
                type="button"
                variant="light"
            >
                {t('node-resources.title')}
            </Button>
            <div id={contentId}>
                <Collapse expanded={opened}>
                    <Paper mt="xs" p="sm" radius="md" withBorder>
                        {!details ? (
                            <Text c="dimmed" size="sm">
                                {t('node-resources.unavailable')}
                            </Text>
                        ) : (
                            <Stack gap={6}>
                                {info?.cpuModel && info.cpuModel !== 'unknown' && (
                                    <Text
                                        c="teal"
                                        fw={600}
                                        size="sm"
                                        style={{ overflowWrap: 'anywhere' }}
                                    >
                                        {info.cpuModel}
                                    </Text>
                                )}
                                {items.map(({ key, label, value, Icon }, index) => (
                                    <div key={key}>
                                        {index > 0 && <Divider mb={6} />}
                                        <Flex
                                            align="baseline"
                                            gap={4}
                                            justify="space-between"
                                            wrap="wrap"
                                        >
                                            <Flex align="center" gap={5}>
                                                <Icon aria-hidden size={14} />
                                                <Text c="dimmed" size="xs">
                                                    {label}
                                                </Text>
                                            </Flex>
                                            <Text
                                                ff="monospace"
                                                fw={600}
                                                size="xs"
                                                style={{ overflowWrap: 'anywhere' }}
                                            >
                                                {value}
                                            </Text>
                                        </Flex>
                                    </div>
                                ))}
                            </Stack>
                        )}
                    </Paper>
                </Collapse>
            </div>
        </Box>
    )
}
