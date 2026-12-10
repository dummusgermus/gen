import { dataSource, isDirectoryPickerSupported } from '../data/DataSource';

export class DataConnectView {
    private container: HTMLDivElement;
    private statusElement: HTMLParagraphElement;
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

        const title = document.createElement('h1');
        title.className = 'data-connect-title';
        title.textContent = 'Lokale Daten verbinden';

        const description = document.createElement('p');
        description.className = 'data-connect-copy';
        description.textContent =
            'Wähle den Ordner mit deinen Familiendaten. Erwartet wird people.json und optional der Unterordner people/ mit Porträts und Urkunden. Die Auswahl wird für spätere Besuche gespeichert.';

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

        this.pickButton = document.createElement('button');
        this.pickButton.type = 'button';
        this.pickButton.className = 'data-connect-button';
        this.pickButton.textContent = 'Datenordner auswählen';
        this.pickButton.addEventListener('click', () => {
            void this.handlePick();
        });

        panel.appendChild(brand);
        panel.appendChild(title);
        panel.appendChild(description);
        panel.appendChild(structure);
        panel.appendChild(this.pickButton);
        panel.appendChild(this.statusElement);
        this.container.appendChild(panel);

        if (!isDirectoryPickerSupported()) {
            this.pickButton.disabled = true;
            this.statusElement.textContent =
                'Lokaler Ordnerzugriff ist in diesem Browser nicht verfügbar. Bitte Chrome oder Edge unter HTTPS bzw. localhost verwenden.';
        } else {
            const remembered = dataSource.getDirectoryName();
            if (remembered) {
                this.statusElement.textContent = `Zuletzt verbunden: ${remembered}. Bitte erneut freigeben oder einen anderen Ordner wählen.`;
            }
        }
    }

    private async handlePick() {
        this.pickButton.disabled = true;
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
            this.pickButton.disabled = !isDirectoryPickerSupported();
        }
    }

    public getElement(): HTMLDivElement {
        return this.container;
    }

    public destroy() {
        this.container.remove();
    }
}
