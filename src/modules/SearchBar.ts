import type { Person } from '../types/pedigree';
import { isPersonAlive } from '../utils/personHelpers';

export class SearchBar {
    private container: HTMLDivElement;
    private input: HTMLInputElement;
    private dropdown: HTMLDivElement;
    private onPersonSelect: (person: Person) => void;
    private people: Person[];

    constructor(people: Person[], onPersonSelect: (person: Person) => void) {
        this.people = people;
        this.onPersonSelect = onPersonSelect;
        this.container = document.createElement('div');
        this.container.className = 'search-container';

        const inputContainer = document.createElement('div');
        inputContainer.style.position = 'relative';

        this.input = document.createElement('input');
        this.input.type = 'text';
        this.input.className = 'search-input';
        this.input.placeholder = 'Nach einer Person suchen...';
        this.input.addEventListener('input', () => this.handleInput());
        this.input.addEventListener('focus', () => this.showDropdown());

        inputContainer.appendChild(this.input);
        this.container.appendChild(inputContainer);

        this.dropdown = document.createElement('div');
        this.dropdown.className = 'search-dropdown';
        this.dropdown.style.display = 'none';
        this.container.appendChild(this.dropdown);

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!this.container.contains(e.target as Node)) {
                this.hideDropdown();
            }
        });
    }

    private handleInput() {
        const query = this.input.value.toLowerCase();
        if (query === '') {
            this.hideDropdown();
            return;
        }

        const filtered = this.people.filter(person =>
            person.name.toLowerCase().includes(query)
        );

        if (filtered.length > 0) {
            this.showDropdown();
            this.renderDropdown(filtered);
        } else {
            this.hideDropdown();
        }
    }

    private showDropdown() {
        if (this.input.value) {
            this.dropdown.style.display = 'block';
        }
    }

    private hideDropdown() {
        this.dropdown.style.display = 'none';
    }

    private renderDropdown(people: Person[]) {
        this.dropdown.innerHTML = '';
        people.forEach(person => {
            const button = document.createElement('button');
            button.className = 'search-item';
            button.innerHTML = `
                <div class="search-item-name">${this.escapeHtml(person.name)}<span class="person-id"> #${this.escapeHtml(person.id)}</span></div>
                <div class="search-item-details">
                    ${this.formatYearRange(person)}
                </div>
            `;
            button.addEventListener('click', () => {
                // Navigate to person detail page
                window.location.hash = `person/${person.id}`;
                this.input.value = '';
                this.hideDropdown();
                // Also call onPersonSelect for tree/map view behavior
                this.onPersonSelect(person);
            });
            this.dropdown.appendChild(button);
        });
    }

    private formatYearRange(person: Person): string {
        const birth = person.birthYear || '?';
        const alive = isPersonAlive(person);
        
        if (person.deathYear) {
            // Has death year: show birth-death (dead)
            return `${birth}-${person.deathYear}`;
        } else if (alive) {
            // Alive but no death year: show birth-Present
            return `${birth}-Heute`;
        } else {
            // Dead (default) but no death year: show birth-?
            if (person.birthYear) {
                return `${birth}-?`;
            } else {
                // No birth year either: just show ?
                return '?';
            }
        }
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    public getElement(): HTMLDivElement {
        return this.container;
    }
}

