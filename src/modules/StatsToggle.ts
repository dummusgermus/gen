export class StatsToggle {
    private button: HTMLButtonElement;
    private onToggle: () => void;
    private isStatsView = false;

    constructor(onToggle: () => void) {
        this.onToggle = onToggle;
        this.button = document.createElement('button');
        this.button.className = 'stats-toggle';
        this.button.setAttribute('aria-label', 'Statistiken');
        this.button.title = 'Statistiken';
        this.button.addEventListener('click', () => {
            this.isStatsView = !this.isStatsView;
            this.updateIcon();
            this.onToggle();
        });
        this.updateIcon();
    }

    private updateIcon() {
        if (this.isStatsView) {
            this.button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 15.75l-2.489-2.489m0 0a3.375 3.375 0 10-4.773-4.773 3.375 3.375 0 004.774 4.774zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            `;
            this.button.setAttribute('aria-label', 'Zurück zum Stammbaum');
            this.button.title = 'Stammbaum';
        } else {
            this.button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                </svg>
            `;
            this.button.setAttribute('aria-label', 'Statistiken');
            this.button.title = 'Statistiken';
        }
        this.button.classList.toggle('active', this.isStatsView);
    }

    public setStatsView(isStatsView: boolean) {
        this.isStatsView = isStatsView;
        this.updateIcon();
    }

    public getElement(): HTMLButtonElement {
        return this.button;
    }
}
