import NiceModal, { useModal } from '@ebay/nice-modal-react'
import { Drawer } from '@mantine/core'
import { useForm, schemaResolver } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { INTERNAL_SQUADS_MODE, SECURITY_LAYERS } from '@remnawave/backend-contract'
import { useTranslation } from 'react-i18next'
import { PiListChecks } from 'react-icons/pi'

import { useNiceMantineModal } from '@shared/_modals/use-nice-modal'
import { queryClient } from '@shared/api'
import {
    QueryKeys,
    useCreateHost,
    useGetConfigProfiles,
    useGetHostTags,
    useGetInternalSquads,
    useGetNodes,
    useGetSubscriptionSettings,
    useGetSubscriptionTemplates
} from '@shared/api/hooks'
import {
    CreateHostRequestBodySchema,
    hostKindOf,
    TCreateHostRequestBody
} from '@shared/api/hosts-contract'
import { LoadingScreen } from '@shared/ui'
import { BaseHostForm } from '@shared/ui/forms/hosts/base-host-form'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { parseJsonField } from '@shared/utils/misc'

export const CreateHostDrawer = NiceModal.create(() => {
    const { t } = useTranslation()

    const modal = useModal()
    const { modalProps, hide } = useNiceMantineModal({
        modal,
        drawer: true
    })

    const { data: configProfiles } = useGetConfigProfiles()
    const { data: nodes } = useGetNodes()
    const { data: internalSquads } = useGetInternalSquads()
    const { data: templates } = useGetSubscriptionTemplates()
    const { data: hostTags } = useGetHostTags()
    const { data: subscriptionSettings } = useGetSubscriptionSettings()

    const form = useForm<TCreateHostRequestBody>({
        mode: 'uncontrolled',
        name: 'create-host-form',
        validateInputOnBlur: true,
        onValuesChange: (values) => {
            if (typeof values.vlessRouteId === 'string' && values.vlessRouteId === '') {
                form.setFieldValue('vlessRouteId', null)
            }
        },
        validate: schemaResolver(CreateHostRequestBodySchema),

        initialValues: {
            isDisabled: true,
            securityLayer: SECURITY_LAYERS.DEFAULT,
            port: 0,
            remark: '',
            address: '',
            isQwdtt: false,
            isAwg: false,
            isOlcrtc: false,
            isAnytls: false,
            isNaive: false,
            isMieru: false,
            inbound: {
                configProfileUuid: '',
                configProfileInboundUuid: ''
            },
            internalSquads: {
                mode: INTERNAL_SQUADS_MODE.EXCLUDE,
                squads: []
            }
        }
    })

    const { mutate: createHost, isPending: isCreateHostPending } = useCreateHost({
        mutationFns: {
            onSuccess: async () => {
                hide()

                await queryClient.refetchQueries({
                    queryKey: QueryKeys.hosts.getAllTags.queryKey
                })

                await queryClient.refetchQueries({
                    queryKey: QueryKeys.hosts.getAllHosts.queryKey
                })
            }
        }
    })

    const handleSubmit = form.onSubmit(async (values) => {
        const sidecarKind = hostKindOf(values)
        if (sidecarKind !== 'xray') {
            const { inbound: _inbound, ...rest } = values
            createHost({
                variables: {
                    ...rest,
                    isQwdtt: sidecarKind === 'qwdtt',
                    isAwg: sidecarKind === 'awg',
                    isOlcrtc: sidecarKind === 'olcrtc',
                    isAnytls: sidecarKind === 'anytls',
                    isNaive: sidecarKind === 'naive',
                    isMieru: sidecarKind === 'mieru',
                    address: (values.address ?? '').trim(),
                    // olcRTC clients join the call room; the port is not used.
                    port: values.isOlcrtc ? values.port || 443 : values.port,
                    sockoptParams: parseJsonField(values.sockoptParams),
                    muxParams: parseJsonField(values.muxParams),
                    xhttpExtraParams: parseJsonField(values.xhttpExtraParams),
                    finalMask: parseJsonField(values.finalMask)
                }
            })
            return null
        }

        if (!values.inbound?.configProfileInboundUuid || !values.inbound.configProfileUuid) {
            notifications.show({
                title: t('common.message.error'),
                message: t('create-host-modal.widget.please-select-the-config-profile-and-inbound'),
                color: 'red'
            })

            return null
        }

        createHost({
            variables: {
                ...values,
                sockoptParams: parseJsonField(values.sockoptParams),
                muxParams: parseJsonField(values.muxParams),
                xhttpExtraParams: parseJsonField(values.xhttpExtraParams),
                finalMask: parseJsonField(values.finalMask),
                inbound: {
                    configProfileInboundUuid: values.inbound.configProfileInboundUuid,
                    configProfileUuid: values.inbound.configProfileUuid
                }
            }
        })

        return null
    })

    form.watch('inbound.configProfileInboundUuid', ({ value }) => {
        const configProfileUuid = form.getValues().inbound?.configProfileUuid
        if (!configProfileUuid) {
            return
        }

        const configProfile = configProfiles?.configProfiles.find(
            (configProfile) => configProfile.uuid === configProfileUuid
        )
        if (configProfile) {
            form.setFieldValue(
                'port',
                configProfile.inbounds.find((inbound) => inbound.uuid === value)?.port ?? 0
            )
        }
    })

    return (
        <Drawer
            {...modalProps}
            padding="lg"
            position="right"
            size="700px"
            title={
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={PiListChecks}
                    iconVariant="soft"
                    title={t('create-host-modal.widget.new-host')}
                />
            }
        >
            {!configProfiles ||
            !nodes ||
            !templates ||
            !internalSquads ||
            !hostTags ||
            !subscriptionSettings ? (
                <LoadingScreen />
            ) : (
                <BaseHostForm
                    configProfiles={configProfiles.configProfiles}
                    form={form as never}
                    handleSubmit={handleSubmit}
                    hostTags={hostTags.tags}
                    internalSquads={internalSquads.internalSquads}
                    isSubmitting={isCreateHostPending}
                    nodes={nodes}
                    responseRules={subscriptionSettings.responseRules?.rules ?? []}
                    subscriptionTemplates={templates.templates}
                />
            )}
        </Drawer>
    )
})
