type THostLink = {
    uuid: string
    remark: string
    address: string
    port: number
    inbound?: {
        configProfileUuid: null | string
        configProfileInboundUuid: null | string
    } | null
}

export function linkedHosts(hosts: THostLink[], profileUuid: string, inboundUuids: string[]) {
    const ids = new Set(inboundUuids)
    return hosts.flatMap((host) => {
        const inboundUuid = host.inbound?.configProfileInboundUuid
        return inboundUuid &&
            ids.has(inboundUuid) &&
            host.inbound?.configProfileUuid === profileUuid
            ? [
                  {
                      uuid: host.uuid,
                      inboundUuid,
                      remark: host.remark,
                      address: host.address,
                      port: host.port
                  }
              ]
            : []
    })
}

export function hostsSnapshot(hosts: ReturnType<typeof linkedHosts>) {
    return JSON.stringify(hosts.map((host) => JSON.stringify(host)).sort())
}
