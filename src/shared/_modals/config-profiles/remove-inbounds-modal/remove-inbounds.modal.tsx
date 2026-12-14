import NiceModal, { useModal } from '@ebay/nice-modal-react'
import { Alert, Badge, Button, Checkbox, Group, Loader, Stack, Text } from '@mantine/core'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TbTrash } from 'react-icons/tb'

import { useNiceMantineModal } from '@shared/_modals/use-nice-modal'
import {
    configProfilesQueryKeys,
    hostsQueryKeys,
    useGetConfigProfile,
    useGetHosts,
    useRemoveConfigProfileInbounds
} from '@shared/api/hooks'
import { queryClient } from '@shared/api/query-client'
import { CompoundModalShared } from '@shared/ui/compound-modal/compound-modal.shared'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { parseProfileJson } from '@shared/utils/xray-inbound'
import { hostsSnapshot, linkedHosts } from '@shared/utils/xray-inbound/linked-inbound-hosts'
import { prepareInboundRemoval } from '@shared/utils/xray-inbound/remove-profile-inbounds'

interface IProps {
    profileName: string
    profileUuid: string
}

function snapshot(value: {
    config: unknown
    updatedAt: unknown
    nodes: { uuid: string }[]
    inbounds: { uuid: string; tag: string }[]
}) {
    return JSON.stringify([
        value.config,
        value.updatedAt,
        value.nodes.map((item) => item.uuid).sort(),
        value.inbounds.map(({ uuid, tag }) => [uuid, tag])
    ])
}

export const RemoveInboundsModal = NiceModal.create(({ profileName, profileUuid }: IProps) => {
    const modal = useModal()
    const { modalProps, hide } = useNiceMantineModal({ modal })
    const { t } = useTranslation()
    const [selectedIds, setSelectedIds] = useState<string[]>([])
    const [selectedHostIds, setSelectedHostIds] = useState<string[]>([])
    const [review, setReview] = useState(false)
    const [checking, setChecking] = useState(false)
    const [error, setError] = useState<
        'changed' | 'reload' | 'hosts-changed' | 'hosts-load' | 'submit' | null
    >(null)
    const inFlight = useRef(false)
    const reviewedProfile = useRef<string | null>(null)
    const checkedHostSnapshots = useRef(new Map<string, string>())

    const {
        data: profile,
        isFetching,
        isError,
        refetch
    } = useGetConfigProfile({
        route: { uuid: profileUuid },
        rQueryParams: { staleTime: 0, refetchOnMount: 'always' }
    })
    const hostsQuery = useGetHosts({
        rQueryParams: { enabled: review, staleTime: 0 }
    })
    const linked = linkedHosts(hostsQuery.data ?? [], profileUuid, selectedIds)
    const { mutateAsync: removeInbounds, isPending } = useRemoveConfigProfileInbounds()
    const locked = checking || isPending
    const selected = (profile?.inbounds ?? []).filter((item) => selectedIds.includes(item.uuid))
    const selectionTags = selected.map((item) => item.tag)

    const normalize = (value: unknown) =>
        typeof value === 'string' ? parseProfileJson(value).config : value
    const draft = prepareInboundRemoval(normalize(profile?.config), selectionTags)
    const lastManaged =
        (profile?.nodes.length ?? 0) > 0 && selected.length === profile?.inbounds.length
    const issue =
        selected.length === 0
            ? undefined
            : lastManaged
              ? t('remove-inbounds-modal.errors.last-active')
              : 'error' in draft
                ? t(`remove-inbounds-modal.errors.${draft.error}`, {
                      tags: draft.tags?.join(', ') ?? ''
                  })
                : undefined
    const canReview =
        !!profile &&
        !isFetching &&
        !isError &&
        selected.length === selectedIds.length &&
        selected.length > 0 &&
        !issue &&
        !locked

    const apply = async () => {
        if (
            !canReview ||
            !review ||
            !profile ||
            inFlight.current ||
            !hostsQuery.data ||
            hostsQuery.isFetching ||
            hostsQuery.isError
        )
            return
        const reviewedLinks = hostsSnapshot(linked)
        const hostsToDelete = linked.filter(
            (host) =>
                selectedHostIds.includes(host.uuid) &&
                checkedHostSnapshots.current.get(host.uuid) === hostsSnapshot([host])
        )
        if (hostsToDelete.length !== selectedHostIds.length) {
            setSelectedHostIds([])
            setError('hosts-changed')
            return
        }
        inFlight.current = true
        setChecking(true)
        setError(null)
        try {
            const [latest, latestHosts] = await Promise.all([
                refetch({ throwOnError: true }).catch(() => undefined),
                hostsQuery.refetch({ throwOnError: true }).catch(() => undefined)
            ])
            if (!latestHosts?.data) {
                setError('hosts-load')
                return
            }
            if (
                hostsSnapshot(linkedHosts(latestHosts.data, profileUuid, selectedIds)) !==
                reviewedLinks
            ) {
                setSelectedHostIds([])
                setError('hosts-changed')
                return
            }
            if (!latest?.data) {
                setError('reload')
                return
            }
            const current = latest.data
            const currentSelection = current.inbounds.filter((item) =>
                selectedIds.includes(item.uuid)
            )
            const stillMatches =
                currentSelection.length === selectedIds.length &&
                selected.every((item) =>
                    currentSelection.some(
                        (found) => found.uuid === item.uuid && found.tag === item.tag
                    )
                )

            if (!stillMatches || snapshot(current) !== reviewedProfile.current) {
                setSelectedIds(currentSelection.map((item) => item.uuid))
                setReview(false)
                setError('changed')
                return
            }

            const result = prepareInboundRemoval(normalize(current.config), selectionTags)
            if (
                'error' in result ||
                (current.nodes.length > 0 && currentSelection.length === current.inbounds.length)
            ) {
                setReview(false)
                setError('changed')
                return
            }

            await removeInbounds({
                variables: {
                    profileUuid,
                    expectedUpdatedAt: new Date(current.updatedAt).toISOString(),
                    expectedNodeUuids: current.nodes.map(({ uuid }) => uuid),
                    inboundUuids: currentSelection.map(({ uuid }) => uuid),
                    hosts: hostsToDelete
                }
            })
            void queryClient.invalidateQueries({
                queryKey: configProfilesQueryKeys._def
            })
            void queryClient.invalidateQueries({ queryKey: hostsQueryKeys._def })
            hide()
        } catch {
            setReview(false)
            setSelectedHostIds([])
            setError('submit')
            void queryClient.invalidateQueries({
                queryKey: configProfilesQueryKeys._def
            })
            void queryClient.invalidateQueries({ queryKey: hostsQueryKeys._def })
        } finally {
            inFlight.current = false
            setChecking(false)
        }
    }

    return (
        <CompoundModalShared
            modalProps={{
                ...modalProps,
                closeOnClickOutside: false,
                size: 'lg',
                onClose: () => {
                    if (!inFlight.current) hide()
                }
            }}
            title={
                <BaseOverlayHeader
                    iconColor="red"
                    IconComponent={TbTrash}
                    iconVariant="soft"
                    subtitle={profile?.name ?? profileName}
                    title={t('remove-inbounds-modal.title')}
                />
            }
        >
            <Stack gap="md">
                {isFetching && !profile && <Loader size="sm" />}
                {isError && !profile && (
                    <Alert color="red">{t('remove-inbounds-modal.errors.reload')}</Alert>
                )}
                {error && (
                    <Alert color="orange">{t(`remove-inbounds-modal.errors.${error}`)}</Alert>
                )}
                {profile && (
                    <>
                        <Text c="dimmed" size="sm">
                            {t(
                                review
                                    ? 'remove-inbounds-modal.confirm-description'
                                    : 'remove-inbounds-modal.description'
                            )}
                        </Text>
                        {review ? (
                            <>
                                <Alert color="orange">
                                    {t('remove-inbounds-modal.impact')}
                                    {selectedHostIds.length > 0 && (
                                        <Text mt="xs" size="sm">
                                            {t('remove-inbounds-modal.hosts.impact')}
                                        </Text>
                                    )}
                                    {profile.nodes.length > 0 && (
                                        <Text mt="xs" size="sm">
                                            {t('remove-inbounds-modal.affected-nodes', {
                                                count: profile.nodes.length
                                            })}
                                        </Text>
                                    )}
                                </Alert>
                                <Stack gap="xs">
                                    {selected.map((item) => (
                                        <Text
                                            fw={600}
                                            key={item.uuid}
                                            size="sm"
                                            style={{ overflowWrap: 'anywhere' }}
                                        >
                                            {item.tag}
                                        </Text>
                                    ))}
                                </Stack>
                                <Stack
                                    gap="sm"
                                    role="group"
                                    aria-label={t('remove-inbounds-modal.hosts.title')}
                                >
                                    <Text fw={700}>{t('remove-inbounds-modal.hosts.title')}</Text>
                                    {hostsQuery.isFetching && <Loader size="sm" />}
                                    {hostsQuery.isError ? (
                                        <Alert color="red">
                                            <Stack align="start" gap="xs">
                                                <Text size="sm">
                                                    {t('remove-inbounds-modal.errors.hosts-load')}
                                                </Text>
                                                <Button
                                                    size="xs"
                                                    variant="light"
                                                    onClick={() => void hostsQuery.refetch()}
                                                >
                                                    {t('remove-inbounds-modal.hosts.retry')}
                                                </Button>
                                            </Stack>
                                        </Alert>
                                    ) : hostsQuery.data && linked.length === 0 ? (
                                        <Text c="dimmed" size="sm">
                                            {t('remove-inbounds-modal.hosts.empty')}
                                        </Text>
                                    ) : (
                                        linked.length > 0 && (
                                            <>
                                                <Text c="dimmed" size="sm">
                                                    {t('remove-inbounds-modal.hosts.help')}
                                                </Text>
                                                {linked.map((host) => (
                                                    <Checkbox
                                                        key={host.uuid}
                                                        label={
                                                            <Text
                                                                size="sm"
                                                                style={{ overflowWrap: 'anywhere' }}
                                                            >
                                                                {host.remark}
                                                            </Text>
                                                        }
                                                        description={
                                                            <Text
                                                                component="span"
                                                                size="xs"
                                                                style={{ overflowWrap: 'anywhere' }}
                                                            >
                                                                {`${host.address}:${host.port} · ${selected.find((inbound) => inbound.uuid === host.inboundUuid)?.tag ?? ''}`}
                                                            </Text>
                                                        }
                                                        checked={selectedHostIds.includes(
                                                            host.uuid
                                                        )}
                                                        disabled={locked || hostsQuery.isFetching}
                                                        onChange={(event) => {
                                                            const checked =
                                                                event.currentTarget.checked
                                                            if (checked)
                                                                checkedHostSnapshots.current.set(
                                                                    host.uuid,
                                                                    hostsSnapshot([host])
                                                                )
                                                            else
                                                                checkedHostSnapshots.current.delete(
                                                                    host.uuid
                                                                )
                                                            setError(null)
                                                            setSelectedHostIds((ids) =>
                                                                checked
                                                                    ? [...ids, host.uuid]
                                                                    : ids.filter(
                                                                          (id) => id !== host.uuid
                                                                      )
                                                            )
                                                        }}
                                                        size="md"
                                                    />
                                                ))}
                                            </>
                                        )
                                    )}
                                </Stack>
                            </>
                        ) : (
                            <Stack
                                gap="sm"
                                role="group"
                                aria-label={t('remove-inbounds-modal.title')}
                            >
                                {profile.inbounds.length === 0 && (
                                    <Text>{t('remove-inbounds-modal.empty')}</Text>
                                )}
                                {profile.inbounds.map((item) => (
                                    <Checkbox
                                        checked={selectedIds.includes(item.uuid)}
                                        description={
                                            <Group gap={6}>
                                                <Badge size="sm" variant="light">
                                                    {item.type}
                                                </Badge>
                                                {item.port != null && (
                                                    <Text size="xs">{item.port}</Text>
                                                )}
                                                {item.network && (
                                                    <Text size="xs">{item.network}</Text>
                                                )}
                                            </Group>
                                        }
                                        disabled={locked}
                                        key={item.uuid}
                                        label={
                                            <Text
                                                fw={600}
                                                size="sm"
                                                style={{ overflowWrap: 'anywhere' }}
                                            >
                                                {item.tag}
                                            </Text>
                                        }
                                        onChange={(event) => {
                                            const checked = event.currentTarget.checked
                                            setError(null)
                                            setSelectedIds((ids) =>
                                                checked
                                                    ? [...ids, item.uuid]
                                                    : ids.filter((id) => id !== item.uuid)
                                            )
                                        }}
                                        size="md"
                                    />
                                ))}
                            </Stack>
                        )}
                        {issue && <Alert color="orange">{issue}</Alert>}
                        <Group justify="space-between" wrap="wrap">
                            <Button
                                disabled={locked}
                                onClick={
                                    review
                                        ? () => {
                                              setSelectedHostIds([])
                                              setReview(false)
                                          }
                                        : hide
                                }
                                variant="subtle"
                            >
                                {t(review ? 'remove-inbounds-modal.back' : 'common.action.cancel')}
                            </Button>
                            {review ? (
                                <Button
                                    color="red"
                                    disabled={
                                        !canReview ||
                                        !hostsQuery.data ||
                                        hostsQuery.isError ||
                                        hostsQuery.isFetching
                                    }
                                    loading={locked}
                                    onClick={() => void apply()}
                                >
                                    {selectedHostIds.length > 0
                                        ? t('remove-inbounds-modal.hosts.confirm', {
                                              count: selectedHostIds.length
                                          })
                                        : t('remove-inbounds-modal.confirm')}
                                </Button>
                            ) : (
                                <Button
                                    color="red"
                                    disabled={!canReview}
                                    onClick={() => {
                                        if (!profile) return
                                        reviewedProfile.current = snapshot(profile)
                                        setReview(true)
                                    }}
                                    variant="light"
                                >
                                    {t('remove-inbounds-modal.review', {
                                        count: selected.length
                                    })}
                                </Button>
                            )}
                        </Group>
                    </>
                )}
            </Stack>
        </CompoundModalShared>
    )
})
