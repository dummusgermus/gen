import { debugManager } from './DebugManager';
import { HOTKEYS } from './hotkeys';
import { portraitAltManager } from './PortraitAltManager';

export class HotkeyHelp {
    private container: HTMLDivElement;
    private listElement: HTMLUListElement;
    private unsubscribeDebug: (() => void) | null = null;
    private unsubscribePortrait: (() => void) | null = null;

    constructor() {
        this.container = document.createElement('div');
        this.container.className = 'hotkey-help';
        this.container.setAttribute('aria-label', 'Tastenkürzel');

        const title = document.createElement('div');
        title.className = 'hotkey-help-title';
        title.textContent = 'Hotkeys';

        this.listElement = document.createElement('ul');
        this.listElement.className = 'hotkey-help-list';

        this.container.appendChild(title);
        this.container.appendChild(this.listElement);

        this.renderList();
        this.setVisible(debugManager.isEnabled());

        this.unsubscribeDebug = debugManager.subscribe((enabled) => {
            this.setVisible(enabled);
        });

        this.unsubscribePortrait = portraitAltManager.subscribe(() => {
            this.renderList();
        });
    }

    private renderList() {
        this.listElement.innerHTML = '';

        for (const hotkey of HOTKEYS) {
            const item = document.createElement('li');
            item.className = 'hotkey-help-item';

            const key = document.createElement('kbd');
            key.className = 'hotkey-help-key';
            key.textContent = hotkey.key;

            const description = document.createElement('span');
            description.className = 'hotkey-help-description';
            description.textContent = hotkey.description;

            item.appendChild(key);
            item.appendChild(description);

            if (hotkey.key === 'Y' && portraitAltManager.prefersAlt()) {
                const active = document.createElement('span');
                active.className = 'hotkey-help-active';
                active.textContent = 'an';
                item.appendChild(active);
            }

            if (hotkey.key === 'X' && debugManager.isEnabled()) {
                const active = document.createElement('span');
                active.className = 'hotkey-help-active';
                active.textContent = 'an';
                item.appendChild(active);
            }

            this.listElement.appendChild(item);
        }
    }

    private setVisible(visible: boolean) {
        this.container.classList.toggle('visible', visible);
        if (visible) this.renderList();
    }

    public getElement(): HTMLDivElement {
        return this.container;
    }

    public destroy() {
        this.unsubscribeDebug?.();
        this.unsubscribePortrait?.();
        this.unsubscribeDebug = null;
        this.unsubscribePortrait = null;
        this.container.remove();
    }
}
