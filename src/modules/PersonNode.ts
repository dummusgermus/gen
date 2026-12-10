import type { Person } from '../types/pedigree';
import { dataSource } from '../data/DataSource';
import { formatShortName, getPortraitFilenames, isPersonAlive } from '../utils/personHelpers';
import { PORTRAIT_IMG_ONERROR, portraitAltManager } from './PortraitAltManager';

export class PersonNode {
    private element: HTMLAnchorElement;
    private loadToken = 0;

    constructor(person: Person, isSelected: boolean = false) {
        this.element = document.createElement('a');
        this.element.href = `#person/${person.id}`;
        this.element.className = 'person-node';
        if (isSelected) {
            this.element.classList.add('selected');
        }

        this.element.addEventListener('click', (e) => {
            window.location.hash = `person/${person.id}`;
            e.preventDefault();
        });

        this.updateContent(person, isSelected);
    }

    public update(person: Person, isSelected: boolean) {
        this.updateContent(person, isSelected);
        if (isSelected) {
            this.element.classList.add('selected');
        } else {
            this.element.classList.remove('selected');
        }
    }

    private updateContent(person: Person, isSelected: boolean) {
        void isSelected;
        const filenames = getPortraitFilenames(person);

        this.element.innerHTML = `
            <div class="person-node-content">
                <div class="person-node-avatar">
                    <img
                        alt="${this.escapeHtml(person.name)}"
                        style="display: none;"
                        onerror="${PORTRAIT_IMG_ONERROR}"
                    />
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="display: flex;">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" 
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                </div>
                <div class="person-node-info">
                    <h3 class="person-node-name">${this.escapeHtml(formatShortName(person))}<span class="person-id"> #${this.escapeHtml(person.id)}</span></h3>
                    <div class="person-node-details">
                        ${this.formatPersonDetails(person)}
                    </div>
                </div>
            </div>
        `;

        void this.loadPortraits(person, filenames);
    }

    private async loadPortraits(
        person: Person,
        filenames: { primary: string | null; alt: string | null }
    ) {
        const token = ++this.loadToken;
        const img = this.element.querySelector('img');
        if (!img) return;

        let primaryUrl: string | null = null;
        let altUrl: string | null = null;

        if (filenames.primary?.startsWith('blob:') || filenames.primary?.startsWith('http') || filenames.primary?.startsWith('/')) {
            primaryUrl = filenames.primary;
        } else if (filenames.primary) {
            primaryUrl = await dataSource.resolvePersonFile(person.id, filenames.primary);
        }

        if (token !== this.loadToken) return;

        if (filenames.alt && !filenames.alt.startsWith('blob:') && !filenames.alt.startsWith('http') && !filenames.alt.startsWith('/')) {
            altUrl = await dataSource.resolvePersonFile(person.id, filenames.alt);
        } else if (filenames.alt) {
            altUrl = filenames.alt;
        }

        if (token !== this.loadToken || !primaryUrl) return;

        const preferAlt = portraitAltManager.prefersAlt() && !!altUrl;
        const src = preferAlt ? altUrl! : primaryUrl;

        img.dataset.portraitPrimary = primaryUrl;
        if (altUrl) {
            img.dataset.portraitAlt = altUrl;
        } else {
            delete img.dataset.portraitAlt;
        }

        if (preferAlt) {
            img.dataset.fallbackSrc = primaryUrl;
            img.dataset.showing = 'alt';
        } else {
            delete img.dataset.fallbackSrc;
            img.dataset.showing = 'primary';
        }

        img.src = src;
        img.style.display = '';
        const sibling = img.nextElementSibling;
        if (sibling instanceof SVGElement) {
            sibling.style.display = 'none';
        }
    }

    private formatPersonDetails(person: Person): string {
        const isAlive = isPersonAlive(person);

        let html = '';

        const hasBirthData = person.birthYear || person.birthLocation;
        const hasDeathData = person.deathYear || person.deathLocation;

        const showBirthIcon = !isAlive && hasBirthData && !hasDeathData;
        const showDeathIcon = !isAlive && hasDeathData && !hasBirthData;

        if (hasBirthData) {
            html += '<div>';
            if (showBirthIcon) {
                html += '*';
            }
            if (person.birthYear) {
                html += `${person.birthYear}`;
                if (person.birthLocation) {
                    html += ` • ${this.escapeHtml(person.birthLocation.place)}`;
                }
            } else if (person.birthLocation) {
                html += this.escapeHtml(person.birthLocation.place);
            }
            html += '</div>';
        }

        if (!isAlive && hasDeathData) {
            html += '<div>';
            if (showDeathIcon) {
                html += '†';
            }
            if (person.deathYear) {
                html += `${person.deathYear}`;
                if (person.deathLocation) {
                    html += ` • ${this.escapeHtml(person.deathLocation.place)}`;
                }
            } else if (person.deathLocation) {
                html += this.escapeHtml(person.deathLocation.place);
            }
            html += '</div>';
        }

        return html;
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    public getElement(): HTMLAnchorElement {
        return this.element;
    }
}
