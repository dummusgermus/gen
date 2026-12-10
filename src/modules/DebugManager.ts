import { isTypingTarget } from './hotkeys';

type DebugListener = (enabled: boolean) => void;

class DebugManager {
    private enabled: boolean;
    private listeners: Set<DebugListener> = new Set();

    constructor() {
        this.enabled = localStorage.getItem('debugMode') === 'true';
        this.apply(this.enabled);

        window.addEventListener('keydown', (event) => {
            if (event.key !== 'x' && event.key !== 'X') return;
            if (isTypingTarget(event.target)) return;

            event.preventDefault();
            this.toggle();
        });
    }

    private apply(enabled: boolean) {
        document.documentElement.classList.toggle('debug-mode', enabled);
    }

    public isEnabled(): boolean {
        return this.enabled;
    }

    public toggle() {
        this.setEnabled(!this.enabled);
    }

    public setEnabled(enabled: boolean) {
        this.enabled = enabled;
        localStorage.setItem('debugMode', String(enabled));
        this.apply(enabled);
        this.listeners.forEach((listener) => listener(enabled));
    }

    public subscribe(listener: DebugListener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
}

export const debugManager = new DebugManager();
