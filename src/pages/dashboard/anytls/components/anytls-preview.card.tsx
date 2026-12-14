import { Button, Card, Code, Group, Stack, Text, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { TbEye } from 'react-icons/tb'

import { useGetAnytlsSubscriptionPreview } from '@shared/api/hooks'

/** Masked JSON subscription document, as /api/sub/:shortUuid/anytls renders it. */
export function AnytlsPreviewCard() {
    const { t } = useTranslation()
    const { data, isFetching, refetch } = useGetAnytlsSubscriptionPreview()

    let pretty = data?.document ?? ''
    try {
        pretty = pretty ? JSON.stringify(JSON.parse(pretty), null, 2) : ''
    } catch {
        // keep the raw document
    }

    return (
        <Card padding="lg" radius="md" withBorder>
            <Stack gap="sm">
                <Group justify="space-between">
                    <Group gap="xs">
                        <TbEye size={20} />
                        <Title order={4}>{t('anytls.page.component.subscription-preview')}</Title>
                    </Group>
                    <Button
                        loading={isFetching}
                        onClick={() => void refetch()}
                        size="xs"
                        variant="light"
                    >
                        {t('anytls.page.component.load-preview')}
                    </Button>
                </Group>
                <Text c="dimmed" size="sm">
                    {t('anytls.page.component.subscription-preview-description')}
                </Text>
                {pretty && (
                    <Code block style={{ maxHeight: 360, overflow: 'auto' }}>
                        {pretty}
                    </Code>
                )}
            </Stack>
        </Card>
    )
}
