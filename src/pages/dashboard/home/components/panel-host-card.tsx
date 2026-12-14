import {
    Badge,
    Box,
    Divider,
    Group,
    Paper,
    Progress,
    Stack,
    Text,
    ThemeIcon,
    Title
} from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { TbCpu } from 'react-icons/tb'

import { PanelSystemStats } from '@shared/api/system-contract/panel-host'
import { prettifyBytesUtil } from '@shared/utils/bytes'

import runtimeClasses from './runtime-detail-card/runtime-detail-card.module.css'

const bytes = (value: number | undefined) =>
    value === undefined ? '—' : value === 0 ? '0 B' : prettifyBytesUtil(value)

const ResourceRow = ({
    color,
    label,
    total,
    used
}: {
    color: string
    label: string
    total: number | undefined
    used: number | undefined
}) => {
    const value = used === undefined ? bytes(total) : `${bytes(used)} / ${bytes(total)}`
    const percent =
        used !== undefined && total !== undefined && total > 0
            ? Math.max(0, Math.min(100, (100 * used) / total))
            : undefined

    const { t } = useTranslation()

    return (
        <Stack gap={4}>
            <Group gap={4} justify="space-between">
                <Text c="dimmed" size="sm">
                    {label}
                </Text>
                <Text ff="monospace" fw={700} size="sm">
                    {value}
                </Text>
            </Group>
            {percent !== undefined && (
                <Progress
                    aria-label={`${label}: ${t('home.panel-host.used-total')}`}
                    color={color}
                    size="xs"
                    value={percent}
                />
            )}
        </Stack>
    )
}

export const PanelHostCard = ({ data, stale }: { data: PanelSystemStats; stale: boolean }) => {
    const { t, i18n } = useTranslation()
    const { panelHost } = data
    const speed = panelHost?.cpuSpeedMHz
    const cpuFrequency = speed
        ? new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 }).format(
              speed >= 1000 ? speed / 1000 : speed
          ) +
          ' ' +
          t(speed >= 1000 ? 'home.panel-host.ghz' : 'home.panel-host.mhz')
        : undefined

    return (
        <Paper
            aria-labelledby="panel-host-heading"
            className={runtimeClasses.card}
            component="section"
            p={{ base: 'sm', sm: 'md' }}
            radius="lg"
            withBorder
        >
            <Box aria-hidden="true" className={runtimeClasses.topAccent} />
            <Stack gap="sm">
                <Group align="flex-start" gap="sm" wrap="nowrap">
                    <ThemeIcon
                        aria-hidden="true"
                        color="teal"
                        radius="md"
                        size="lg"
                        variant="light"
                    >
                        <TbCpu size={21} />
                    </ThemeIcon>
                    <Box miw={0}>
                        <Title ff="monospace" id="panel-host-heading" order={4}>
                            {t('home.panel-host.title')}
                        </Title>
                        <Badge color={stale ? 'yellow' : 'teal'} mt={4} variant="light">
                            {t(stale ? 'home.panel-host.stale' : 'home.panel-host.online')}
                        </Badge>
                    </Box>
                </Group>

                <Stack className={runtimeClasses.memorySection} gap="xs">
                    <div>
                        <Text c="dimmed" size="sm">
                            {t('home.panel-host.cpu')}
                        </Text>
                        <Text ff="monospace" fw={700} size="sm">
                            {data.cpu.cores > 0 ? `${data.cpu.cores} vCPU` : '—'}
                            {cpuFrequency && ` · ${cpuFrequency}`}
                        </Text>
                        {panelHost?.cpuModel && (
                            <Text c="dimmed" size="xs" style={{ overflowWrap: 'anywhere' }}>
                                {panelHost.cpuModel}
                            </Text>
                        )}
                    </div>
                    <Divider />
                    <ResourceRow
                        color="violet"
                        label={t('home.panel-host.ram')}
                        total={panelHost?.ram?.total ?? data.memory.total}
                        used={panelHost?.ram?.used}
                    />
                    <Divider />
                    <ResourceRow
                        color="teal"
                        label={t('home.panel-host.disk')}
                        total={panelHost?.disk?.total}
                        used={panelHost?.disk?.used}
                    />
                </Stack>

                {panelHost && (
                    <Group gap="sm">
                        <Text c="dimmed" ff="monospace" size="sm">
                            {panelHost.os}
                        </Text>
                        <Text c="dimmed" ff="monospace" size="sm">
                            {t('home.panel-host.swap')}: {bytes(panelHost.swap?.total)}
                        </Text>
                    </Group>
                )}
            </Stack>
        </Paper>
    )
}
