import { Button, Card, Group, Stack, Text } from '@mantine/core'
import { TbCloudDownload } from 'react-icons/tb'
import type { Translate } from './maintenance.locales'
import { formatSize, isBackupId, type Data } from './maintenance.model'

interface BackupArchiveListProps {
    rows: Data[]
    busy: boolean
    t: Translate
    formatDate: (value: unknown) => string
    download: (id: string) => void
}

export function BackupArchiveList({ rows, busy, t, formatDate, download }: BackupArchiveListProps) {
    return <Stack gap="xs">
        {rows.map((row, i) => {
            const id = isBackupId(row.id) ? row.id : null
            const created = formatDate(row.createdAt)
            const size = formatSize(row.sizeBytes)
            return <Card key={id ?? i} withBorder padding="sm" radius="md">
                <details>
                    <summary
                        aria-label={`${t('created')}: ${created}; ${t('size')}: ${size}; ${id ?? t('unknown')}`}
                        style={{ cursor: 'pointer', lineHeight: 1.6 }}
                    >
                        <Text component="span" size="sm" fw={600}>{created}</Text>
                        {' · '}
                        <Text component="span" size="sm" c="dimmed">{size}</Text>
                    </summary>
                    <Stack gap="xs" pt="sm">
                        <Text fw={600} size="sm" style={{ overflowWrap: 'anywhere' }}>{id ?? t('unknown')}</Text>
                        {typeof row.sha256 === 'string' && /^[a-f0-9]{64}$/.test(row.sha256) &&
                            <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>{t('checksum')}: {row.sha256}</Text>}
                        <Group>
                            {id ? <Button color="teal" variant="light" size="xs" leftSection={<TbCloudDownload/>} disabled={busy} onClick={() => download(id)}>{t('download')}</Button> : <Text size="xs" c="dimmed">{t('noDownload')}</Text>}
                        </Group>
                    </Stack>
                </details>
            </Card>
        })}
    </Stack>
}
