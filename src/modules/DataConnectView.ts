import { dataSource, isDirectoryPickerSupported } from '../data/DataSource';

export class DataConnectView {
    private container: HTMLDivElement;
    private statusElement: HTMLParagraphElement;
    private restoreButton: HTMLButtonElement | null = null;
    private pickButton: HTMLButtonElement;
    private onConnected: () => void;

    constructor(onConnected: () => void) {
        this.onConnected = onConnected;

        this.container = document.createElement('div');
        this.container.className = 'data-connect-view';

        const panel = document.createElement('div');
        panel.className = 'data-connect-panel';

        const brand = document.createElement('img');
        brand.className = 'data-connect-logo';
        brand.src = '/genealogy_logo_reduced.png';
        brand.alt = 'Stammbaum';

        const rememberedName = dataSource.getRememberedDirectoryName();
        const hasRemembered = dataSource.hasRememberedDirectory() && !!rememberedName;

        const title = document.createElement('h1');
        title.className = 'data-connect-title';
        title.textContent = hasRemembered ? 'Datenordner öffnen' : 'Lokale Daten verbinden';

        const description = document.createElement('p');
        description.className = 'data-connect-copy';
        description.textContent = hasRemembered
            ? `Der Ordner „${rememberedName}“ ist gespeichert. Mit einem Klick erneut freigeben — der Browser verlangt das nach dem Neustart.`
            : 'Wähle den Ordner mit deinen Familiendaten. Erwartet wird people.json und optional der Unterordner people/ mit Porträts und Urkunden. Die Auswahl wird für spätere Besuche gespeichert.';

        const structure = document.createElement('pre');
        structure.className = 'data-connect-structure';
        structure.textContent = `datenordner/
  people.json
  standesaemter.json   (optional)
  people/
    1/
      portrait.png
      geburtsurkunde.pdf`;

        this.statusElement = document.createElement('p');
        this.statusElement.className = 'data-connect-status';

        const actions = document.createElement('div');
        actions.className = 'data-connect-actions';

        if (hasRemembered) {
            this.restoreButton = document.createElement('button');
            this.restoreButton.type = 'button';
            this.restoreButton.className = 'data-connect-button';
            this.restoreButton.textContent = `„${rememberedName}“ öffnen`;
            this.restoreButton.addEventListener('click', () => {
                void this.handleRestore();
            });
            actions.appendChild(this.restoreButton);
        }

        this.pickButton = document.createElement('button');
        this.pickButton.type = 'button';
        this.pickButton.className = hasRemembered
            ? 'data-connect-button data-connect-button-secondary'
            : 'data-connect-button';
        this.pickButton.textContent = hasRemembered
            ? 'Anderen Ordner wählen'
            : 'Datenordner auswählen';
        this.pickButton.addEventListener('click', () => {
            void this.handlePick();
        });
        actions.appendChild(this.pickButton);

        panel.appendChild(brand);
        panel.appendChild(title);
        panel.appendChild(description);
        if (!hasRemembered) {
            panel.appendChild(structure);
        }
        panel.appendChild(actions);
        panel.appendChild(this.statusElement);
        this.container.appendChild(panel);

        if (!isDirectoryPickerSupported()) {
            this.pickButton.disabled = true;
            if (this.restoreButton) this.restoreButton.disabled = true;
            this.statusElement.textContent =
                'Lokaler Ordnerzugriff ist in diesem Browser nicht verfügbar. Bitte Chrome oder Edge unter HTTPS bzw. localhost verwenden.';
        }
    }

    private setBusy(busy: boolean) {
        this.pickButton.disabled = busy || !isDirectoryPickerSupported();
        if (this.restoreButton) {
            this.restoreButton.disabled = busy || !isDirectoryPickerSupported();
        }
    }

    private async handleRestore() {
        this.setBusy(true);
        this.statusElement.textContent = 'Gespeicherten Ordner wird geöffnet…';

        try {
            await dataSource.restoreRememberedDirectory();
            this.statusElement.textContent = 'Daten geladen.';
            this.onConnected();
        } catch (error) {
            const message =
                error instanceof Error ? error.message : 'Gespeicherter Ordner konnte nicht geladen werden.';
            this.statusElement.textContent = `${message} Bitte Ordner erneut wählen.`;
            console.error(error);
        } finally {
            this.setBusy(false);
        }
    }

    private async handlePick() {
        this.setBusy(true);
        this.statusElement.textContent = 'Ordnerauswahl wird geöffnet…';

        try {
            await dataSource.pickDirectory();
            this.statusElement.textContent = 'Daten geladen.';
            this.onConnected();
        } catch (error) {
            const aborted =
                error instanceof DOMException &&
                (error.name === 'AbortError' || error.name === 'NotAllowedError');

            if (aborted) {
                this.statusElement.textContent = 'Auswahl abgebrochen.';
            } else {
                const message =
                    error instanceof Error ? error.message : 'Ordner konnte nicht geladen werden.';
                this.statusElement.textContent = message;
                console.error(error);
            }
        } finally {
            this.setBusy(false);
        }
    }

    public getElement(): HTMLDivElement {
        return this.container;
    }

    public destroy() {
        this.container.remove();
    }
}
