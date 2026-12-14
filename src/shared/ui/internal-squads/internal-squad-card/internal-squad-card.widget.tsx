import { Badge, Card, Group, Text } from '@mantine/core'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { PiTag, PiUsers } from 'react-icons/pi'
import { TbCirclesRelation } from 'react-icons/tb'

import { showModal } from '@shared/_modals/show-modal'
import { AnytlsIcon, AwgIcon, MieruIcon, NaiveIcon, OlcrtcIcon, QwdttIcon } from '@shared/ui/logos'
import { formatInt } from '@shared/utils/misc'

import classes from './Checkbox.module.css'
import { IProps } from './interfaces'

export const InternalSquadCardShared = memo((props: IProps) => {
    const { internalSquad } = props
    const { t } = useTranslation()

    const handleOpenEditModal = (squadUuid: string) => {
        showModal('internalSquads_internalSquadsInboundsDrawer', {
            squadUuid
        })
    }

    if (!internalSquad) {
        return null
    }

    return (
        <Card
            className={classes.compactRoot}
            key={internalSquad.uuid}
            onClick={() => handleOpenEditModal(internalSquad.uuid)}
        >
            <Group align="center" gap="xs" justify="space-between" wrap="nowrap">
                <Group align="center" gap="xs" style={{ flex: 1, minWidth: 0 }} wrap="nowrap">
                    <TbCirclesRelation size={20} />
                    <Text className={classes.compactLabel} size="xs" truncate>
                        {internalSquad.name}
                    </Text>
                </Group>

                <Group gap="xs" wrap="nowrap">
                    <Badge
                        color="teal"
                        leftSection={<PiUsers size="16" />}
                        size="md"
                        variant="light"
                        visibleFrom="sm"
                    >
                        {formatInt(internalSquad.info.membersCount, {
                            thousandSeparator: ','
                        })}{' '}
                    </Badge>
                    <Badge color="blue" leftSection={<PiTag size="16" />} size="md" variant="light">
                        {internalSquad.info.inboundsCount}
                    </Badge>
                    {internalSquad.includeQwdtt ? (
                        <Badge
                            color="violet"
                            leftSection={<QwdttIcon size={14} />}
                            size="md"
                            variant="light"
                        >
                            {t('constants.qwdtt')}
                        </Badge>
                    ) : null}
                    {internalSquad.includeAwg ? (
                        <Badge
                            color="orange"
                            leftSection={<AwgIcon size={14} />}
                            size="md"
                            variant="light"
                        >
                            {t('constants.awg-short')}
                        </Badge>
                    ) : null}
                    {internalSquad.includeOlcrtc ? (
                        <Badge
                            color="grape"
                            leftSection={<OlcrtcIcon size={14} />}
                            size="md"
                            variant="light"
                        >
                            {t('constants.olcrtc')}
                        </Badge>
                    ) : null}
                    {internalSquad.includeAnytls ? (
                        <Badge
                            color="indigo"
                            leftSection={<AnytlsIcon size={14} />}
                            size="md"
                            variant="light"
                        >
                            {t('constants.anytls')}
                        </Badge>
                    ) : null}
                    {(internalSquad as { includeNaive?: boolean }).includeNaive ? (
                        <Badge
                            color="cyan"
                            leftSection={<NaiveIcon size={14} />}
                            size="md"
                            variant="light"
                        >
                            {t('constants.naive')}
                        </Badge>
                    ) : null}
                    {internalSquad.includeMieru ? (
                        <Badge
                            color="lime"
                            leftSection={<MieruIcon size={14} />}
                            size="md"
                            variant="light"
                        >
                            {t('constants.mieru')}
                        </Badge>
                    ) : null}
                </Group>
            </Group>
        </Card>
    )
})
