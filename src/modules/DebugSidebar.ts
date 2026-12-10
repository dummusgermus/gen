import { dataSource } from '../data/DataSource';
import { debugManager } from './DebugManager';
import {
    clearCertificateCache,
    documentLabel,
    getDocumentTodos,
    type DocumentTodo,
} from './DocumentStatus';

interface DebugSidebarOptions {
    onDataChanged?: () => void;
    onDisconnect?: () => void;
}

export class DebugSidebar {
    private container: HTMLElement;
    private listElement: HTMLDivElement;
    private statusElement: HTMLParagraphElement;
    private dataStatusElement: HTMLParagraphElement;
    private unsubscribe: (() => void) | null = null;
    private loadToken = 0;
    private onDataChanged?: () => void;
    private onDisconnect?: () => void;

    constructor(options: DebugSidebarOptions = {}) {
        this.onDataChanged = options.onDataChanged;
        this.onDisconnect = options.onDisconnect;

        this.container = document.createElement('aside');
        this.container.className = 'debug-sidebar';
        this.container.setAttribute('aria-label', 'Debug Todo');

        const header = document.createElement('div');
        header.className = 'debug-sidebar-header';

        const titleBlock = document.createElement('div');
        const title = document.createElement('h2');
        title.className = 'debug-sidebar-title';
        title.textContent = 'Nächste Urkunden';

        const hint = document.createElement('p');
        hint.className = 'debug-sidebar-hint';
        hint.textContent = 'X · Debug aus';

        titleBlock.appendChild(title);
        titleBlock.appendChild(hint);

        const refreshButton = document.createElement('button');
        refreshButton.type = 'button';
        refreshButton.className = 'debug-sidebar-refresh';
        refreshButton.setAttribute('aria-label', 'Todo-Liste aktualisieren');
        refreshButton.title = 'Aktualisieren';
        refreshButton.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
            </svg>
        `;
        refreshButton.addEventListener('click', () => {
            clearCertificateCache();
            void this.loadTodos();
        });

        header.appendChild(titleBlock);
        header.appendChild(refreshButton);

        const dataSection = document.createElement('section');
        dataSection.className = 'debug-data-section';

        const dataTitle = document.createElement('h3');
        dataTitle.className = 'debug-data-title';
        dataTitle.textContent = 'Datenquelle';

        this.dataStatusElement = document.createElement('p');
        this.dataStatusElement.className = 'debug-data-status';

        const dataActions = document.createElement('div');
        dataActions.className = 'debug-data-actions';

        const changeButton = document.createElement('button');
        changeButton.type = 'button';
        changeButton.className = 'debug-data-button';
        changeButton.textContent = 'Ordner ändern';
        changeButton.addEventListener('click', () => {
            void this.changeDataFolder();
        });

        const disconnectButton = document.createElement('button');
        disconnectButton.type = 'button';
        disconnectButton.className = 'debug-data-button debug-data-button-secondary';
        disconnectButton.textContent = 'Trennen';
        disconnectButton.addEventListener('click', () => {
            this.onDisconnect?.();
        });

        dataActions.appendChild(changeButton);
        dataActions.appendChild(disconnectButton);
        dataSection.appendChild(dataTitle);
        dataSection.appendChild(this.dataStatusElement);
        dataSection.appendChild(dataActions);
        this.updateDataStatus();

        this.statusElement = document.createElement('p');
        this.statusElement.className = 'debug-sidebar-status';

        this.listElement = document.createElement('div');
        this.listElement.className = 'debug-sidebar-list';

        this.container.appendChild(header);
        this.container.appendChild(dataSection);
        this.container.appendChild(this.statusElement);
        this.container.appendChild(this.listElement);

        this.unsubscribe = debugManager.subscribe((enabled) => {
            this.setVisible(enabled);
            if (enabled) {
                this.updateDataStatus();
                void this.loadTodos();
            }
        });

        this.setVisible(debugManager.isEnabled());
        if (debugManager.isEnabled()) {
            void this.loadTodos();
        }
    }

    private updateDataStatus() {
        const status = dataSource.getStatus();
        if (status.state === 'ready') {
            const media = status.hasMediaFolder
                ? 'Medienordner OK'
                : 'Kein people/-Medienordner (Porträts/Urkunden fehlen)';
            this.dataStatusElement.textContent = `${status.directoryName} · ${status.peopleCount} Personen · ${media}`;
        } else if (status.state === 'error') {
            this.dataStatusElement.textContent = status.message;
        } else {
            this.dataStatusElement.textContent = 'Keine Daten verbunden';
        }
    }

    private async changeDataFolder() {
        this.dataStatusElement.textContent = 'Ordnerauswahl…';
        try {
            await dataSource.reconnect();
            this.updateDataStatus();
            this.onDataChanged?.();
        } catch (error) {
            const aborted =
                error instanceof DOMException &&
                (error.name === 'AbortError' || error.name === 'NotAllowedError');
            if (!aborted) {
                const message =
                    error instanceof Error ? error.message : 'Ordner konnte nicht geladen werden.';
                this.dataStatusElement.textContent = message;
                console.error(error);
            } else {
                this.updateDataStatus();
            }
        }
    }

    private setVisible(visible: boolean) {
        this.container.classList.toggle('visible', visible);
    }

    private async loadTodos() {
        const token = ++this.loadToken;
        this.statusElement.textContent = 'Prüfe Urkunden…';
        this.listElement.innerHTML = '';

        try {
            const todos = await getDocumentTodos(dataSource.getPeople(), '1');
            if (token !== this.loadToken) return;
            this.renderTodos(todos);
        } catch {
            if (token !== this.loadToken) return;
            this.statusElement.textContent = 'Fehler beim Laden der Todo-Liste.';
        }
    }

    private renderTodos(todos: DocumentTodo[]) {
        this.listElement.innerHTML = '';

        if (todos.length === 0) {
            this.statusElement.textContent = 'Keine offenen Urkunden in der aktuellen Kette.';
            return;
        }

        this.statusElement.textContent =
            todos.length === 1
                ? '1 Person in der Warteschlange'
                : `${todos.length} Personen in der Warteschlange`;

        for (const todo of todos) {
            const item = document.createElement('a');
            item.className = 'debug-todo-item';
            item.href = `#person/${todo.person.id}`;

            const nameRow = document.createElement('div');
            nameRow.className = 'debug-todo-name-row';

            const name = document.createElement('span');
            name.className = 'debug-todo-name';
            name.textContent = todo.person.name;

            const id = document.createElement('span');
            id.className = 'debug-todo-id';
            id.textContent = `#${todo.person.id}`;

            nameRow.appendChild(name);
            nameRow.appendChild(id);

            const missingList = document.createElement('div');
            missingList.className = 'debug-todo-missing-list';

            for (const doc of todo.missing) {
                const row = document.createElement('div');
                row.className = 'debug-todo-missing';

                const label = document.createElement('div');
                label.className = 'debug-todo-doc-label';
                label.textContent = documentLabel(doc.type);

                const office = document.createElement('div');
                office.className = 'debug-todo-standesamt';
                if (doc.standesamt) {
                    office.textContent = doc.standesamt;
                } else if (doc.place) {
                    office.textContent = `${doc.place} · Standesamt unbekannt`;
                } else {
                    office.textContent = 'Ort / Standesamt unbekannt';
                }

                row.appendChild(label);
                row.appendChild(office);
                missingList.appendChild(row);
            }

            item.appendChild(nameRow);
            item.appendChild(missingList);

            item.addEventListener('click', (event) => {
                event.preventDefault();
                window.location.hash = `person/${todo.person.id}`;
            });

            this.listElement.appendChild(item);
        }
    }

    public getElement(): HTMLElement {
        return this.container;
    }

    public destroy() {
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.container.remove();
    }
}
