export interface ISshViewport {
    height: number
    left: number
    top: number
    width: number
}

interface ILayoutViewport {
    height: number
    width: number
}

interface IVisualViewport extends ILayoutViewport {
    offsetLeft: number
    offsetTop: number
}

/** The visual viewport contracts for the Android/iOS on-screen keyboard; the layout viewport may not. */
export function resolveSshViewport(
    layout: ILayoutViewport,
    visual?: IVisualViewport | null
): ISshViewport {
    const size = (visualValue: number | undefined, layoutValue: number) =>
        Math.max(
            1,
            Math.floor(
                visualValue !== undefined && visualValue > 0 && Number.isFinite(visualValue)
                    ? visualValue
                    : layoutValue
            )
        )
    const offset = (value: number | undefined) =>
        Math.max(0, Math.round(value !== undefined && Number.isFinite(value) ? value : 0))

    return {
        height: size(visual?.height, layout.height),
        left: offset(visual?.offsetLeft),
        top: offset(visual?.offsetTop),
        width: size(visual?.width, layout.width)
    }
}
