import { Stack, TextInput, Group, Button, Checkbox } from '@mantine/core'
import { useField } from '@mantine/form'
import { CreateInternalSquadCommand } from '@remnawave/backend-contract'
import { t } from 'i18next'
import { useState } from 'react'

import { showModal } from '@shared/_modals/show-modal'
import { queryClient } from '@shared/api'
import { useCreateInternalSquad } from '@shared/api/hooks/internal-squads/internal-squads.mutation.hooks'
import { QueryKeys } from '@shared/api/hooks/keys-factory'
import { AnytlsIcon, AwgIcon, MieruIcon, NaiveIcon, OlcrtcIcon, QwdttIcon } from '@shared/ui/logos'

interface IProps {
    onClose: () => void
}

export const CreateInternalSquadContent = (props: IProps) => {
    const { onClose } = props

    const handleUpdate = async () => {
        await queryClient.refetchQueries({
            queryKey: QueryKeys.internalSquads.getInternalSquads.queryKey
        })
    }

    const [includeQwdtt, setIncludeQwdtt] = useState(false)
    const [includeAwg, setIncludeAwg] = useState(false)
    const [includeOlcrtc, setIncludeOlcrtc] = useState(false)
    const [includeAnytls, setIncludeAnytls] = useState(false)
    const [includeNaive, setIncludeNaive] = useState(false)
    const [includeMieru, setIncludeMieru] = useState(false)

    const nameField = useField<CreateInternalSquadCommand.RequestBody['name']>({
        initialValue: '',
        validateOnChange: true,
        validate: (value) => {
            const result = CreateInternalSquadCommand.RequestBodySchema.omit({
                inbounds: true
            }).safeParse({ name: value })
            return result.success ? null : result.error.issues[0]?.message
        }
    })
    const { mutate: createInternalSquad, isPending } = useCreateInternalSquad({
        mutationFns: {
            onSuccess: (data) => {
                onClose()

                handleUpdate()

                showModal('internalSquads_internalSquadsInboundsDrawer', {
                    squadUuid: data.uuid
                })
            },

            onError: (error) => {
                nameField.setError(error.message)
            }
        }
    })

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault()
                createInternalSquad({
                    variables: {
                        name: nameField.getValue(),
                        inbounds: [],
                        includeQwdtt,
                        includeAwg,
                        includeOlcrtc,
                        includeAnytls,
                        includeNaive,
                        includeMieru
                    }
                })
            }}
        >
            <Stack gap="md">
                <TextInput
                    data-autofocus
                    label={t('internal-squad-header-action-buttons.feature.squad-name')}
                    placeholder={t('internal-squad-header-action-buttons.feature.enter-squad-name')}
                    required
                    {...nameField.getInputProps()}
                />
                <Checkbox
                    checked={includeQwdtt}
                    description={t('internal-squads.drawer.widget.include-qwdtt-description')}
                    label={
                        <Group component="span" gap={6} wrap="nowrap">
                            <QwdttIcon size={16} />
                            {t('internal-squads.drawer.widget.include-qwdtt')}
                        </Group>
                    }
                    onChange={(event) => setIncludeQwdtt(event.currentTarget.checked)}
                />
                <Checkbox
                    checked={includeAwg}
                    description={t('internal-squads.drawer.widget.include-awg-description')}
                    label={
                        <Group component="span" gap={6} wrap="nowrap">
                            <AwgIcon size={16} />
                            {t('internal-squads.drawer.widget.include-awg')}
                        </Group>
                    }
                    onChange={(event) => setIncludeAwg(event.currentTarget.checked)}
                />
                <Checkbox
                    checked={includeOlcrtc}
                    description={t('internal-squads.drawer.widget.include-olcrtc-description')}
                    label={
                        <Group component="span" gap={6} wrap="nowrap">
                            <OlcrtcIcon size={16} />
                            {t('internal-squads.drawer.widget.include-olcrtc')}
                        </Group>
                    }
                    onChange={(event) => setIncludeOlcrtc(event.currentTarget.checked)}
                />
                <Checkbox
                    checked={includeAnytls}
                    description={t('internal-squads.drawer.widget.include-anytls-description')}
                    label={
                        <Group component="span" gap={6} wrap="nowrap">
                            <AnytlsIcon size={16} />
                            {t('internal-squads.drawer.widget.include-anytls')}
                        </Group>
                    }
                    onChange={(event) => setIncludeAnytls(event.currentTarget.checked)}
                />
                <Checkbox
                    checked={includeNaive}
                    description={t('internal-squads.drawer.widget.include-naive-description')}
                    label={
                        <Group component="span" gap={6} wrap="nowrap">
                            <NaiveIcon size={16} />
                            {t('internal-squads.drawer.widget.include-naive')}
                        </Group>
                    }
                    onChange={(event) => setIncludeNaive(event.currentTarget.checked)}
                />
                <Checkbox
                    checked={includeMieru}
                    description={t('internal-squads.drawer.widget.include-mieru-description')}
                    label={
                        <Group component="span" gap={6} wrap="nowrap">
                            <MieruIcon size={16} />
                            {t('internal-squads.drawer.widget.include-mieru')}
                        </Group>
                    }
                    onChange={(event) => setIncludeMieru(event.currentTarget.checked)}
                />
                <Group justify="flex-end">
                    <Button color="gray" onClick={onClose} variant="soft">
                        {t('common.action.cancel')}
                    </Button>

                    <Button
                        color="teal"
                        disabled={!!nameField.error || nameField.getValue().length === 0}
                        loading={isPending}
                        type="submit"
                        variant="default"
                    >
                        {t('common.action.create')}
                    </Button>
                </Group>
            </Stack>
        </form>
    )
}
