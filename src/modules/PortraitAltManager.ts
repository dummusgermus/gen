import { isTypingTarget } from './hotkeys';

type PortraitAltListener = (preferAlt: boolean) => void;

const STORAGE_KEY = 'preferAltPortraits';

class PortraitAltManager {
    private preferAlt: boolean;
    private listeners: Set<PortraitAltListener> = new Set();

    constructor() {
        this.preferAlt = localStorage.getItem(STORAGE_KEY) === 'true';
        this.apply(this.preferAlt);

        window.addEventListener('keydown', (event) => {
            if (event.key !== 'y' && event.key !== 'Y') return;
            if (isTypingTarget(event.target)) return;

            event.preventDefault();
            this.toggle();
        });
    }

    private apply(preferAlt: boolean) {
        document.documentElement.classList.toggle('prefer-alt-portraits', preferAlt);
        this.refreshImages();
    }

    /** Update all marked portrait images to match the current preference. */
    public refreshImages() {
        const images = document.querySelectorAll<HTMLImageElement>('img[data-portrait-primary]');

        images.forEach((img) => {
            const primary = img.dataset.portraitPrimary;
            if (!primary) return;

            const alt = img.dataset.portraitAlt || '';
            const useAlt = this.preferAlt && !!alt;

            img.style.display = '';
            const sibling = img.nextElementSibling;
            if (sibling instanceof SVGElement) {
                sibling.style.display = 'none';
            }

            if (useAlt) {
                img.dataset.fallbackSrc = primary;
                img.dataset.showing = 'alt';
                img.src = alt;
            } else {
                delete img.dataset.fallbackSrc;
                img.dataset.showing = 'primary';
                img.src = primary;
            }
        });

        document.querySelectorAll<HTMLButtonElement>('.person-detail-portrait-toggle').forEach((toggle) => {
            const showingAlt = toggle
                .closest('.person-detail-image-section')
                ?.querySelector<HTMLImageElement>('img[data-portrait-primary]')
                ?.dataset.showing === 'alt';

            toggle.title = showingAlt ? 'Aufgewertet' : 'Original';
            toggle.setAttribute(
                'aria-label',
                showingAlt ? 'Aufgewertetes Foto anzeigen' : 'Originalfoto anzeigen'
            );
        });
    }

    public prefersAlt(): boolean {
        return this.preferAlt;
    }

    public toggle() {
        this.setPreferAlt(!this.preferAlt);
    }

    public setPreferAlt(preferAlt: boolean) {
        this.preferAlt = preferAlt;
        localStorage.setItem(STORAGE_KEY, String(preferAlt));
        this.apply(preferAlt);
        this.listeners.forEach((listener) => listener(preferAlt));
    }

    public subscribe(listener: PortraitAltListener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
}

export const portraitAltManager = new PortraitAltManager();

/** Inline onerror handler for portrait images with optional fallback. */
export const PORTRAIT_IMG_ONERROR =
    "if(this.dataset.fallbackSrc){const s=this.dataset.fallbackSrc;delete this.dataset.fallbackSrc;this.src=s;}else{this.style.display='none';const next=this.nextElementSibling;if(next)next.style.display='flex';const cam=this.parentElement&&this.parentElement.querySelector('.person-detail-image-camera-icon');if(cam)cam.style.display='flex';}";
