export interface HotkeyDefinition {
    key: string;
    description: string;
}

/** Central list of app hotkeys (shown in debug help). */
export const HOTKEYS: HotkeyDefinition[] = [
    { key: 'X', description: 'Debug-Modus' },
    { key: 'Y', description: 'Original-Portraits' },
];

export function isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}
