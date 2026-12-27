import { Button, Group, Stack, Text, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { FitAddon } from '@xterm/addon-fit'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { ITheme, Terminal } from '@xterm/xterm'
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import '@xterm/xterm/css/xterm.css'

import { isWindowHotkey } from '../hotkeys'
import classes from '../NodeSshTerminal.module.css'
import { useTerminalFontActions, useTerminalFontSize } from '../terminal-font.store'
import { TerminalOverlay } from '../window/terminal-overlay'
import { useIsMobileSsh } from '../window/use-mobile-ssh'
import {
    applyMobileModifiers,
    IMobileModifiers,
    mobileArrowKey,
    NO_MOBILE_MODIFIERS
} from './mobile-keys'
import { MobileTerminalToolbar } from './mobile-terminal-toolbar'

const TERMINAL_FONT = 'Fira Mono'
const FALLBACK_STACK = 'ui-monospace, SFMono-Regular, Menlo, monospace'
const TERMINAL_STACK = `'${TERMINAL_FONT}', ${FALLBACK_STACK}`

const THEME: ITheme = {
    background: '#1a1b26',
    black: '#15161e',
    blue: '#7aa2f7',
    brightBlack: '#414868',
    brightBlue: '#7aa2f7',
    brightCyan: '#7dcfff',
    brightGreen: '#9ece6a',
    brightMagenta: '#bb9af7',
    brightRed: '#f7768e',
    brightWhite: '#c0caf5',
    brightYellow: '#e0af68',
    cursor: '#c0caf5',
    cursorAccent: '#1a1b26',
    cyan: '#7dcfff',
    foreground: '#c0caf5',
    green: '#9ece6a',
    magenta: '#bb9af7',
    red: '#f7768e',
    selectionBackground: '#33467c',
    white: '#a9b1d6',
    yellow: '#e0af68'
}

async function loadTerminalFont(family: string): Promise<void> {
    await document.fonts.ready

    const faces = [...document.fonts].filter(
        (face) => face.family.replaceAll(/["']/gu, '') === family
    )

    if (faces.length === 0) throw new Error(`Font family "${family}" is not registered`)

    await Promise.all(faces.map((face) => face.load()))
}

function createTerminal(
    fontFamily: string,
    fontSize: number
): { fit: () => void; terminal: Terminal } {
    const terminal = new Terminal({
        allowProposedApi: true,
        cursorBlink: true,
        fontFamily,
        fontSize,
        lineHeight: 1.2,
        scrollback: 10_000,
        theme: THEME
    })

    const fitAddon = new FitAddon()
    terminal.loadAddon(fitAddon)
    terminal.loadAddon(new WebLinksAddon())
    terminal.loadAddon(new Unicode11Addon())
    terminal.unicode.activeVersion = '11'

    return {
        terminal,
        fit: () => {
            try {
                const next = fitAddon.proposeDimensions()
                if (!next) return
                if (next.cols === terminal.cols && next.rows === terminal.rows) return

                fitAddon.fit()
            } catch {
                // silence
            }
        }
    }
}

function loadRenderer(terminal: Terminal, onUnavailable: () => void): void {
    try {
        const webgl = new WebglAddon()

        webgl.onContextLoss(() => {
            webgl.dispose()
            onUnavailable()
        })

        terminal.loadAddon(webgl)
    } catch {
        onUnavailable()
    }
}

interface IProps {
    isPaused: boolean
    onInput: (data: string) => void
    onResize: (cols: number, rows: number) => void
    onTerminal: (terminal: null | Terminal) => void
}

export const TerminalView = (props: IProps) => {
    const { isPaused, onInput, onResize, onTerminal } = props
    const { t } = useTranslation()
    const isMobile = useIsMobileSsh()

    const warnAboutRenderer = useEffectEvent(() =>
        notifications.show({
            color: 'red',
            message:
                'This browser has no WebGL, which the terminal needs to draw. It keeps working, ' +
                'but redrawing stays noticeably slower until WebGL is enabled.',
            title: t('node-ssh.title')
        })
    )

    const fontSize = useTerminalFontSize()
    const fontActions = useTerminalFontActions()
    const [ready, setReady] = useState(false)
    const [modifiers, setModifiers] = useState(NO_MOBILE_MODIFIERS)
    const [pasteOpen, setPasteOpen] = useState(false)
    const [pasteText, setPasteText] = useState('')

    const containerRef = useRef<HTMLDivElement | null>(null)
    const fitRef = useRef<(() => void) | null>(null)
    const terminalRef = useRef<null | Terminal>(null)
    const modifiersRef = useRef<IMobileModifiers>(NO_MOBILE_MODIFIERS)
    const activeRef = useRef(!isPaused)
    const pasteRequest = useRef(0)

    const updateModifiers = useCallback((value: IMobileModifiers) => {
        modifiersRef.current = value
        setModifiers(value)
    }, [])

    const clearModifiers = useCallback(
        () => updateModifiers(NO_MOBILE_MODIFIERS),
        [updateModifiers]
    )

    const closePaste = useCallback(() => {
        pasteRequest.current += 1
        setPasteOpen(false)
        setPasteText('')
    }, [])

    const isVisible = useEffectEvent(() => !isPaused)
    const isMobileNow = useEffectEvent(() => isMobile)
    const currentFontSize = useEffectEvent(() => fontSize)

    useLayoutEffect(() => {
        activeRef.current = !isPaused
    }, [isPaused])

    useEffect(() => {
        if (!isMobile || isPaused) {
            // Invalidate pending input immediately; refresh the button/dialog state
            // after the current commit without a synchronous effect-triggered render.
            modifiersRef.current = NO_MOBILE_MODIFIERS
            pasteRequest.current += 1
            queueMicrotask(() => {
                setModifiers(NO_MOBILE_MODIFIERS)
                setPasteOpen(false)
                setPasteText('')
            })
        }
        if (isPaused) {
            if (isMobile) terminalRef.current?.blur()
            return
        }

        fitRef.current?.()
        // The soft keyboard must be opened by a deliberate tap, not an asynchronous session event.
        if (!isMobile) terminalRef.current?.focus()
    }, [isMobile, isPaused])

    useEffect(() => {
        if (!terminalRef.current) return

        terminalRef.current.options.fontSize = fontSize
        fitRef.current?.()
    }, [fontSize])

    const handleInput = useEffectEvent((data: string) => {
        if (!isMobile) {
            onInput(data)
            return
        }

        const result = applyMobileModifiers(data, modifiersRef.current)
        if (result.consumed) clearModifiers()
        onInput(result.data)
    })
    const handleResize = useEffectEvent((cols: number, rows: number) => onResize(cols, rows))
    const handleTerminal = useEffectEvent((terminal: null | Terminal) => onTerminal(terminal))

    useEffect(() => {
        const container = containerRef.current
        if (!container) return undefined

        let terminal: Terminal | undefined
        let observer: ResizeObserver | undefined
        let frame = 0
        let resizeFrame = 0
        let disposed = false
        let tap: { time: number; x: number; y: number } | null = null

        const swallowEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') event.stopPropagation()
        }

        const stopScrollChaining = (event: WheelEvent) => {
            if (!event.ctrlKey) event.preventDefault()
        }

        // xterm consumes touch gestures for scrollback; a short stationary tap can still
        // synchronously focus its own textarea on browsers with a soft keyboard.
        const touchStart = (event: TouchEvent) => {
            if (!isMobileNow() || event.touches.length !== 1) {
                tap = null
                return
            }
            const touch = event.touches[0]
            tap = { time: Date.now(), x: touch.clientX, y: touch.clientY }
        }
        const touchMove = (event: TouchEvent) => {
            if (!tap || event.touches.length !== 1) {
                tap = null
                return
            }
            const touch = event.touches[0]
            if (Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > 10) tap = null
        }
        const touchEnd = (event: TouchEvent) => {
            if (
                tap &&
                event.changedTouches.length === 1 &&
                Date.now() - tap.time < 350 &&
                isVisible()
            ) {
                const touch = event.changedTouches[0]
                if (Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) <= 10) {
                    terminal?.focus()
                }
            }
            tap = null
        }
        const touchCancel = () => {
            tap = null
        }

        container.addEventListener('keydown', swallowEscape)
        container.addEventListener('wheel', stopScrollChaining, { passive: false })
        container.addEventListener('touchstart', touchStart, { passive: true })
        container.addEventListener('touchmove', touchMove, { passive: true })
        container.addEventListener('touchend', touchEnd, { passive: true })
        container.addEventListener('touchcancel', touchCancel, { passive: true })

        void (async () => {
            const fontFamily = await loadTerminalFont(TERMINAL_FONT).then(
                () => TERMINAL_STACK,
                () => FALLBACK_STACK
            )

            if (disposed) return

            const created = createTerminal(fontFamily, currentFontSize())
            terminal = created.terminal

            terminal.attachCustomKeyEventHandler((event) => !isWindowHotkey(event))
            terminal.onData((data) => handleInput(data))
            terminal.onResize(({ cols, rows }) => handleResize(cols, rows))

            terminal.open(container)
            // Use xterm's default renderer on touch/mobile browsers (more robust during IME resize).
            if (!isMobileNow()) loadRenderer(terminal, warnAboutRenderer)
            terminal.textarea?.addEventListener('paste', clearModifiers, true)

            const canFit = () =>
                isVisible() && container.clientWidth > 0 && container.clientHeight > 0
            const scheduleFit = () => {
                cancelAnimationFrame(resizeFrame)
                resizeFrame = requestAnimationFrame(() => {
                    if (canFit()) created.fit()
                })
            }

            frame = requestAnimationFrame(() => {
                if (canFit()) created.fit()
                if (isVisible() && !isMobileNow()) created.terminal.focus()
                handleTerminal(created.terminal)
                setReady(true)
            })

            fitRef.current = scheduleFit
            terminalRef.current = created.terminal

            observer = new ResizeObserver(scheduleFit)
            observer.observe(container)
        })()

        return () => {
            disposed = true
            container.removeEventListener('keydown', swallowEscape)
            container.removeEventListener('wheel', stopScrollChaining)
            container.removeEventListener('touchstart', touchStart)
            container.removeEventListener('touchmove', touchMove)
            container.removeEventListener('touchend', touchEnd)
            container.removeEventListener('touchcancel', touchCancel)
            terminal?.textarea?.removeEventListener('paste', clearModifiers, true)
            pasteRequest.current += 1
            cancelAnimationFrame(frame)
            cancelAnimationFrame(resizeFrame)
            fitRef.current = null
            terminalRef.current = null
            observer?.disconnect()
            if (terminal) handleTerminal(null)
            terminal?.dispose()
        }
    }, [clearModifiers])

    const openKeyboard = () => {
        const terminal = terminalRef.current
        if (!terminal) return
        // Android can dismiss the keyboard while the textarea retains focus.
        if (document.activeElement === terminal.textarea) terminal.blur()
        terminal.focus()
    }

    const openPaste = async () => {
        const current = terminalRef.current
        if (!current || !activeRef.current) return

        clearModifiers()
        current.blur()
        const request = ++pasteRequest.current
        setPasteText('')
        setPasteOpen(true)

        try {
            const text = await navigator.clipboard?.readText()
            if (
                text &&
                request === pasteRequest.current &&
                activeRef.current &&
                terminalRef.current === current
            ) {
                setPasteText((typed) => typed || text)
            }
        } catch {
            // HTTP/denied clipboard permission: the user can paste into the editable field manually.
        }
    }

    const submitPaste = () => {
        if (activeRef.current && pasteText) {
            clearModifiers()
            terminalRef.current?.paste(pasteText)
        }
        closePaste()
    }

    return (
        <>
            <div className={classes.terminalHost} ref={containerRef} />
            {isMobile && (
                <MobileTerminalToolbar
                    modifiers={modifiers}
                    onArrow={(direction) => {
                        const terminal = terminalRef.current
                        if (terminal)
                            terminal.input(
                                mobileArrowKey(direction, terminal.modes.applicationCursorKeysMode)
                            )
                    }}
                    onBottom={() => terminalRef.current?.scrollToBottom()}
                    onHideKeyboard={() => {
                        clearModifiers()
                        terminalRef.current?.blur()
                    }}
                    onInterrupt={() => {
                        clearModifiers()
                        terminalRef.current?.input('\x03')
                    }}
                    onKeyboard={openKeyboard}
                    onPaste={() => void openPaste()}
                    onScroll={(pages) => terminalRef.current?.scrollPages(pages)}
                    onSend={(data) => terminalRef.current?.input(data)}
                    onToggleModifier={(modifier) =>
                        updateModifiers({
                            ...modifiersRef.current,
                            [modifier]: !modifiersRef.current[modifier]
                        })
                    }
                    onZoom={fontActions.zoom}
                    ready={ready && !isPaused}
                />
            )}
            {isMobile && pasteOpen && !isPaused && (
                <TerminalOverlay onDismiss={closePaste}>
                    <Stack className={classes.mobilePaste} gap="sm">
                        <Text fw={600}>{t('node-ssh.paste-title')}</Text>
                        <Text c="dimmed" size="xs">
                            {t('node-ssh.paste-hint')}
                        </Text>
                        <Textarea
                            aria-label={t('node-ssh.paste-title')}
                            autosize
                            maxRows={6}
                            minRows={2}
                            onChange={(event) => {
                                // A late clipboard response must not overwrite edits.
                                pasteRequest.current += 1
                                setPasteText(event.currentTarget.value)
                            }}
                            spellCheck={false}
                            value={pasteText}
                        />
                        <Group grow>
                            <Button color="gray" onClick={closePaste} variant="light">
                                {t('common.action.cancel')}
                            </Button>
                            <Button disabled={!pasteText} onClick={submitPaste}>
                                {t('common.action.paste')}
                            </Button>
                        </Group>
                    </Stack>
                </TerminalOverlay>
            )}
        </>
    )
}
