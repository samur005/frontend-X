import { useMediaQuery } from '@mantine/hooks'
import { CSSProperties, useLayoutEffect, useState } from 'react'

import { ISshViewport, resolveSshViewport } from './mobile-viewport'

const MOBILE_SSH_QUERY = '(max-width: 64rem), (hover: none) and (pointer: coarse)'

export const useIsMobileSsh = () =>
    useMediaQuery(MOBILE_SSH_QUERY, undefined, { getInitialValueInEffect: false })

const readViewport = () =>
    resolveSshViewport(
        { height: window.innerHeight, width: window.innerWidth },
        window.visualViewport
    )

export function useMobileSshViewport(enabled: boolean) {
    const [viewport, setViewport] = useState<ISshViewport | null>(() =>
        enabled ? readViewport() : null
    )

    useLayoutEffect(() => {
        if (!enabled) return undefined

        let frame = 0
        const update = () => {
            const next = readViewport()
            setViewport((previous) =>
                previous &&
                previous.height === next.height &&
                previous.width === next.width &&
                previous.left === next.left &&
                previous.top === next.top
                    ? previous
                    : next
            )
        }

        const onChange = () => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(update)
        }

        update()
        const visual = window.visualViewport
        window.addEventListener('resize', onChange)
        visual?.addEventListener('resize', onChange)
        visual?.addEventListener('scroll', onChange)

        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener('resize', onChange)
            visual?.removeEventListener('resize', onChange)
            visual?.removeEventListener('scroll', onChange)
        }
    }, [enabled])

    if (!enabled || !viewport) return { compact: false, style: undefined }

    return {
        compact: viewport.height < 350,
        style: {
            '--ssh-viewport-height': `${viewport.height}px`,
            '--ssh-viewport-left': `${viewport.left}px`,
            '--ssh-viewport-top': `${viewport.top}px`,
            '--ssh-viewport-width': `${viewport.width}px`
        } as CSSProperties
    }
}
