export class MapToggle {
    private button: HTMLButtonElement;
    private onToggle: () => void;
    private isMapView: boolean = false;

    constructor(onToggle: () => void) {
        this.onToggle = onToggle;
        this.button = document.createElement('button');
        this.button.className = 'map-toggle';
        this.button.setAttribute('aria-label', 'Toggle map view');
        this.button.addEventListener('click', () => {
            this.isMapView = !this.isMapView;
            this.updateIcon();
            this.onToggle();
        });
        this.updateIcon();
    }

    private updateIcon() {
        if (this.isMapView) {
            // Tree icon
            this.button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 15.75l-2.489-2.489m0 0a3.375 3.375 0 10-4.773-4.773 3.375 3.375 0 004.774 4.774zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            `;
        } else {
            // Map icon
            this.button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
                </svg>
            `;
        }
    }

    public setMapView(isMapView: boolean) {
        this.isMapView = isMapView;
        this.updateIcon();
    }

    public getElement(): HTMLButtonElement {
        return this.button;
    }
}

