import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { TbClipboardText, TbKeyboardHide, TbKeyboardShow } from 'react-icons/tb'

import classes from '../NodeSshTerminal.module.css'
import { IMobileModifiers, TMobileArrow } from './mobile-keys'

interface IProps {
    modifiers: IMobileModifiers
    onArrow: (direction: TMobileArrow) => void
    onBottom: () => void
    onHideKeyboard: () => void
    onInterrupt: () => void
    onKeyboard: () => void
    onPaste: () => void
    onScroll: (pages: number) => void
    onSend: (data: string) => void
    onToggleModifier: (modifier: keyof IMobileModifiers) => void
    onZoom: (step: number) => void
    ready: boolean
}

interface IKeyProps {
    children: ReactNode
    disabled: boolean
    label: string
    onClick: () => void
    pressed?: boolean
}

const Key = ({ children, disabled, label, onClick, pressed }: IKeyProps) => (
    <button
        aria-label={label}
        aria-pressed={pressed}
        className={classes.mobileKey}
        disabled={disabled}
        onClick={onClick}
        onMouseDown={(event) => event.preventDefault()}
        title={label}
        type="button"
    >
        {children}
    </button>
)

export const MobileTerminalToolbar = (props: IProps) => {
    const { t } = useTranslation()
    const disabled = !props.ready

    return (
        <div
            aria-label={t('node-ssh.mobile-toolbar')}
            className={classes.mobileToolbar}
            role="toolbar"
        >
            <Key disabled={disabled} label={t('node-ssh.show-keyboard')} onClick={props.onKeyboard}>
                <TbKeyboardShow size={20} />
            </Key>
            <Key
                disabled={disabled}
                label={t('node-ssh.hide-keyboard')}
                onClick={props.onHideKeyboard}
            >
                <TbKeyboardHide size={20} />
            </Key>
            <Key
                disabled={disabled}
                label="Ctrl"
                onClick={() => props.onToggleModifier('ctrl')}
                pressed={props.modifiers.ctrl}
            >
                Ctrl
            </Key>
            <Key
                disabled={disabled}
                label="Alt"
                onClick={() => props.onToggleModifier('alt')}
                pressed={props.modifiers.alt}
            >
                Alt
            </Key>
            <Key disabled={disabled} label="Esc" onClick={() => props.onSend('\x1b')}>
                Esc
            </Key>
            <Key disabled={disabled} label="Tab" onClick={() => props.onSend('\t')}>
                Tab
            </Key>
            <Key disabled={disabled} label="←" onClick={() => props.onArrow('D')}>
                ←
            </Key>
            <Key disabled={disabled} label="↑" onClick={() => props.onArrow('A')}>
                ↑
            </Key>
            <Key disabled={disabled} label="↓" onClick={() => props.onArrow('B')}>
                ↓
            </Key>
            <Key disabled={disabled} label="→" onClick={() => props.onArrow('C')}>
                →
            </Key>
            <Key disabled={disabled} label="Enter" onClick={() => props.onSend('\r')}>
                ↵
            </Key>
            <Key disabled={disabled} label="Ctrl+C" onClick={props.onInterrupt}>
                ^C
            </Key>
            <Key disabled={disabled} label={t('common.action.paste')} onClick={props.onPaste}>
                <TbClipboardText size={20} />
            </Key>
            <Key
                disabled={disabled}
                label={t('node-ssh.scroll-up')}
                onClick={() => props.onScroll(-1)}
            >
                Pg↑
            </Key>
            <Key
                disabled={disabled}
                label={t('node-ssh.scroll-down')}
                onClick={() => props.onScroll(1)}
            >
                Pg↓
            </Key>
            <Key disabled={disabled} label={t('node-ssh.scroll-bottom')} onClick={props.onBottom}>
                ↓|
            </Key>
            <Key
                disabled={disabled}
                label={t('node-ssh.zoom-out')}
                onClick={() => props.onZoom(-1)}
            >
                A−
            </Key>
            <Key disabled={disabled} label={t('node-ssh.zoom-in')} onClick={() => props.onZoom(1)}>
                A+
            </Key>
        </div>
    )
}
