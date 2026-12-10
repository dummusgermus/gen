import type { Person } from '../types/pedigree';
import { dataSource } from '../data/DataSource';
import {
    ageAtDeath,
    ageAtMarriage,
    formatFullDate,
    formatShortName,
    getBirthYear,
    getDeathYear,
    getMarriageYear,
    getPathToRoot,
    getPortraitFilenames,
    hasMapCoordinates,
    isPersonAlive,
    parsePersonName,
} from '../utils/personHelpers';
import { PORTRAIT_IMG_ONERROR, portraitAltManager } from './PortraitAltManager';

export type PlaceFocusType = 'birth' | 'death';

export class PersonDetail {
    private container: HTMLDivElement;
    private person: Person | null = null;
    private onShowOnMap?: (personId: string, placeType: PlaceFocusType) => void;

    constructor(onShowOnMap?: (personId: string, placeType: PlaceFocusType) => void) {
        this.onShowOnMap = onShowOnMap;
        this.container = document.createElement('div');
        this.container.className = 'person-detail';
    }

    public showPerson(personId: string) {
        const person = dataSource.getPeople().find(p => p.id === personId);
        if (!person) {
            this.container.innerHTML = '<div>Person not found</div>';
            return;
        }

        this.person = person;
        this.render();
    }

    private formatYearRange(person: Person): string {
        const birthYear = getBirthYear(person);
        const deathYear = getDeathYear(person);
        const birth = birthYear ?? '?';
        const alive = isPersonAlive(person);

        if (deathYear) {
            return `${birth}-${deathYear}`;
        } else if (alive) {
            return `${birth}-Heute`;
        } else if (birthYear) {
            return `${birth}-?`;
        }
        return '?';
    }

    private formatDetailDate(
        fullDate: string | undefined,
        year: number | undefined
    ): string {
        return formatFullDate(fullDate) || (year != null ? String(year) : '');
    }

    private getMapButtonHtml(placeType: PlaceFocusType, location?: { lat: number; lng: number; place: string }): string {
        if (!hasMapCoordinates(location)) return '';

        return `
            <button
                type="button"
                class="person-detail-map-btn"
                data-place-type="${placeType}"
                title="Auf Karte zeigen"
                aria-label="Auf Karte zeigen"
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
            </button>
        `;
    }

    private getParents(person: Person): { father: Person | null; mother: Person | null } {
        // Parents of person n are n*2 (father) and n*2+1 (mother)
        const personId = parseInt(person.id);
        const fatherId = String(personId * 2);
        const motherId = String(personId * 2 + 1);
        
        const people = dataSource.getPeople();
        const father = people.find(p => p.id === fatherId) || null;
        const mother = people.find(p => p.id === motherId) || null;
        
        return { father, mother };
    }

    private getChildren(person: Person): Person[] {
        // Children of person n: if n is even, child = n/2; if n is odd, child = (n-1)/2
        const personId = parseInt(person.id);
        const children: Person[] = [];
        const people = dataSource.getPeople();
        
        let childId: number;
        if (personId % 2 === 0) {
            childId = personId / 2;
        } else {
            childId = (personId - 1) / 2;
        }
        
        // Only add if childId is valid (greater than 0)
        if (childId > 0) {
            const child = people.find(p => p.id === String(childId));
            if (child) {
                children.push(child);
            }
        }
        
        return children;
    }

    private getPartner(person: Person): Person | null {
        // Partner: if person id is even, partner is n+1; if odd, partner is n-1
        const personId = parseInt(person.id);
        if (personId === 1) {
            return null; // Root has no partner
        }
        
        const partnerId = personId % 2 === 0 ? personId + 1 : personId - 1;
        return dataSource.getPeople().find(p => p.id === String(partnerId)) || null;
    }

    private renderDetailName(person: Person): string {
        const { first, middles, last } = parsePersonName(person.name);
        const parts: string[] = [];

        if (first) {
            parts.push(`<span class="person-detail-name-primary">${this.escapeHtml(first)}</span>`);
        }

        for (const middle of middles) {
            parts.push(
                `<span class="person-detail-name-middle">${this.escapeHtml(middle)}</span>`
            );
        }

        if (last) {
            parts.push(`<span class="person-detail-name-primary">${this.escapeHtml(last)}</span>`);
        }

        if (parts.length === 0) {
            return this.escapeHtml(person.name);
        }

        return parts.join(' ');
    }

    private renderPortraitImg(person: Person, className = ''): string {
        const classAttr = className ? ` class="${className}"` : '';
        return `
            <img
                ${classAttr}
                alt="${this.escapeHtml(person.name)}"
                style="display: none;"
                onerror="${PORTRAIT_IMG_ONERROR}"
            />
        `;
    }

    private getEventIcon(type: 'birth' | 'death' | 'alive' | 'marriage'): string {
        if (type === 'birth') {
            return `
                <span class="person-detail-event-icon" title="Geburt" aria-label="Geburt">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
                    </svg>
                </span>
            `;
        }

        if (type === 'marriage') {
            return `
                <span class="person-detail-event-icon" title="Hochzeit" aria-label="Hochzeit">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                        <circle cx="9" cy="12" r="3.25" />
                        <circle cx="15" cy="12" r="3.25" />
                    </svg>
                </span>
            `;
        }

        if (type === 'death') {
            return `
                <span class="person-detail-event-icon" title="Tod" aria-label="Tod">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18M6.75 8.25h10.5M9 12.75v4.5M15 12.75v4.5M8.25 21h7.5" />
                    </svg>
                </span>
            `;
        }

        return `
            <span class="person-detail-event-icon" title="Lebt" aria-label="Lebt">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                </svg>
            </span>
        `;
    }

    private getCertificateIcon(type: 'geburtsurkunde' | 'heiratsurkunde' | 'sterbeurkunde'): string {
        if (type === 'geburtsurkunde') {
            return `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
                </svg>
            `;
        }

        if (type === 'heiratsurkunde') {
            return `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <circle cx="9" cy="12" r="3.25" />
                    <circle cx="15" cy="12" r="3.25" />
                </svg>
            `;
        }

        return `
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v18M6.75 8.25h10.5M9 12.75v4.5M15 12.75v4.5M8.25 21h7.5" />
            </svg>
        `;
    }

    private getSourcesHtml(person: Person): string {
        const certificates: Array<{
            filename: string;
            name: string;
            type: 'geburtsurkunde' | 'heiratsurkunde' | 'sterbeurkunde';
        }> = [
            { filename: 'geburtsurkunde.pdf', name: 'Geburtsurkunde', type: 'geburtsurkunde' },
            { filename: 'heiratsurkunde.pdf', name: 'Heiratsurkunde', type: 'heiratsurkunde' },
            { filename: 'sterbeurkunde.pdf', name: 'Sterbeurkunde', type: 'sterbeurkunde' },
        ];

        let html = '';

        for (const cert of certificates) {
            html += `
                <div class="source-item" data-source-file="${cert.filename}" data-person-id="${this.escapeHtml(person.id)}">
                    <div class="source-icon" title="${this.escapeHtml(cert.name)}">
                        ${this.getCertificateIcon(cert.type)}
                    </div>
                    <a href="#" target="_blank" class="source-link">
                        <div class="source-name">${this.escapeHtml(cert.name)}</div>
                    </a>
                </div>
            `;
        }

        return html;
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    private renderLifeEventSummary(person: Person): string {
        const birthYear = getBirthYear(person);
        const deathYear = getDeathYear(person);
        const birthLabel = this.formatDetailDate(person.birthDate, birthYear);
        const deathLabel = this.formatDetailDate(person.deathDate, deathYear);
        let html = '';

        if (birthLabel || person.birthLocation) {
            html += `
                <div class="person-detail-event-line">
                    ${this.getEventIcon('birth')}
                    <span>${birthLabel ? this.escapeHtml(birthLabel) : ''}${person.birthLocation ? `${birthLabel ? ' • ' : ''}${this.escapeHtml(person.birthLocation.place)}` : ''}</span>
                    ${this.getMapButtonHtml('birth', person.birthLocation)}
                </div>
            `;
        }

        if (deathLabel || person.deathLocation) {
            html += `
                <div class="person-detail-event-line">
                    ${this.getEventIcon('death')}
                    <span>${deathLabel ? this.escapeHtml(deathLabel) : ''}${person.deathLocation ? `${deathLabel ? ' • ' : ''}${this.escapeHtml(person.deathLocation.place)}` : ''}</span>
                    ${this.getMapButtonHtml('death', person.deathLocation)}
                </div>
            `;
        } else if (isPersonAlive(person) && birthYear) {
            html += `
                <div class="person-detail-event-line">
                    ${this.getEventIcon('alive')}
                    <span>Lebt</span>
                </div>
            `;
        }

        return html;
    }

    private renderTimelineEvents(person: Person): string {
        const birthYear = getBirthYear(person);
        const deathYear = getDeathYear(person);
        const marriageYear = getMarriageYear(person);
        const birthLabel = this.formatDetailDate(person.birthDate, birthYear);
        const deathLabel = this.formatDetailDate(person.deathDate, deathYear);
        const marriageLabel = this.formatDetailDate(person.marriageDate, marriageYear);

        type TimelineItem = {
            sortYear: number;
            sortOrder: number;
            html: string;
        };

        const events: TimelineItem[] = [];

        if (birthLabel || person.birthLocation) {
            events.push({
                sortYear: birthYear ?? Number.NEGATIVE_INFINITY,
                sortOrder: 0,
                html: `
                    <div class="timeline-event">
                        <div class="timeline-year">Alter</div>
                        <div class="timeline-content">
                            <div class="timeline-label person-detail-event-line">
                                ${this.getEventIcon('birth')}
                                <span>Geburt</span>
                            </div>
                            <div class="timeline-details person-detail-event-line">
                                <span>${birthLabel ? this.escapeHtml(birthLabel) : ''}${person.birthLocation ? `${birthLabel ? ' • ' : ''}${this.escapeHtml(person.birthLocation.place)}` : ''}</span>
                                ${this.getMapButtonHtml('birth', person.birthLocation)}
                            </div>
                        </div>
                    </div>
                `,
            });
        }

        if (marriageLabel || person.marriageLocation || person.spouseId) {
            const marriageAge = ageAtMarriage(person);
            const ageLabel = marriageAge != null ? String(marriageAge) : '?';
            const spouse = person.spouseId
                ? dataSource.getPeople().find((entry) => entry.id === person.spouseId) || null
                : null;
            const spouseHtml = spouse
                ? `<a href="#person/${spouse.id}" class="timeline-person-link">${this.escapeHtml(formatShortName(spouse))}<span class="person-id"> #${this.escapeHtml(spouse.id)}</span></a>`
                : person.spouseId
                    ? `<span class="timeline-person-missing">Partner #${this.escapeHtml(person.spouseId)}</span>`
                    : '';

            const detailParts = [
                marriageLabel ? this.escapeHtml(marriageLabel) : '',
                person.marriageLocation ? this.escapeHtml(person.marriageLocation.place) : '',
                spouseHtml,
            ].filter(Boolean);

            events.push({
                sortYear: marriageYear ?? Number.POSITIVE_INFINITY - 1,
                sortOrder: 1,
                html: `
                    <div class="timeline-event">
                        <div class="timeline-year">${ageLabel}</div>
                        <div class="timeline-content">
                            <div class="timeline-label person-detail-event-line">
                                ${this.getEventIcon('marriage')}
                                <span>Hochzeit</span>
                            </div>
                            <div class="timeline-details person-detail-event-line">
                                <span>${detailParts.join(' • ')}</span>
                            </div>
                        </div>
                    </div>
                `,
            });
        }

        if (deathLabel || person.deathLocation) {
            const deathAge = ageAtDeath(person);
            const age = deathAge != null ? String(deathAge) : '?';
            events.push({
                sortYear: deathYear ?? Number.POSITIVE_INFINITY,
                sortOrder: 2,
                html: `
                    <div class="timeline-event">
                        <div class="timeline-year">${age}</div>
                        <div class="timeline-content">
                            <div class="timeline-label person-detail-event-line">
                                ${this.getEventIcon('death')}
                                <span>Tod</span>
                            </div>
                            <div class="timeline-details person-detail-event-line">
                                <span>${deathLabel ? this.escapeHtml(deathLabel) : ''}${person.deathLocation ? `${deathLabel ? ' • ' : ''}${this.escapeHtml(person.deathLocation.place)}` : ''}</span>
                                ${this.getMapButtonHtml('death', person.deathLocation)}
                            </div>
                        </div>
                    </div>
                `,
            });
        }

        events.sort((a, b) => a.sortYear - b.sortYear || a.sortOrder - b.sortOrder);
        return events.map((event) => event.html).join('');
    }

    private getBreadcrumbHtml(person: Person): string {
        const path = getPathToRoot(person.id, dataSource.getPeople());
        if (path.length === 0) return '';

        const parts = path.map((entry, index) => {
            const isLast = index === path.length - 1;
            const name = this.escapeHtml(formatShortName(entry));
            const idSuffix = `<span class="person-id"> #${this.escapeHtml(entry.id)}</span>`;

            if (isLast) {
                return `<span class="person-breadcrumb-current">${name}${idSuffix}</span>`;
            }

            return `<a href="#person/${entry.id}" class="person-breadcrumb-link">${name}${idSuffix}</a>`;
        });

        return `
            <nav class="person-breadcrumb" aria-label="Pfad zur Wurzel">
                ${parts.join('<span class="person-breadcrumb-separator">→</span>')}
            </nav>
        `;
    }

    private render() {
        if (!this.person) return;

        const { father, mother } = this.getParents(this.person);
        const children = this.getChildren(this.person);
        const partner = this.getPartner(this.person);

        this.container.innerHTML = `
            <div class="person-detail-header">
                <button class="person-detail-back">
                    ← Zurück
                </button>
                ${this.getBreadcrumbHtml(this.person)}
            </div>
            <div class="person-detail-content">
                <div class="person-detail-main">
                    <div class="person-detail-image-section">
                        <div class="person-detail-image-placeholder">
                            ${this.renderPortraitImg(this.person, 'person-detail-portrait')}
                            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="display: none;">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" 
                                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            <div class="person-detail-image-camera-icon" style="display: none;">
                                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            </div>
                        </div>
                        <button
                            type="button"
                            class="person-detail-portrait-toggle"
                            hidden
                            aria-label="Originalfoto anzeigen"
                            title="Original"
                        >›</button>
                    </div>
                    <div class="person-detail-info">
                        <h1 class="person-detail-name">${this.renderDetailName(this.person)}<span class="person-id"> #${this.escapeHtml(this.person.id)}</span></h1>
                        <div class="person-detail-summary">
                            ${this.renderLifeEventSummary(this.person)}
                        </div>
                    </div>
                </div>
                
                <div class="person-detail-body">
                    <div class="person-detail-timeline">
                        <h2>Zeitleiste</h2>
                        <div class="timeline-events">
                            ${this.renderTimelineEvents(this.person)}
                        </div>
                    </div>
                    
                    <div class="person-detail-sources">
                        <h2>Quellen</h2>
                        <div class="sources-content">
                            ${this.getSourcesHtml(this.person)}
                        </div>
                    </div>
                    
                    <div class="person-detail-family">
                        <h2>Familie</h2>
                        ${father || mother ? `
                            <div class="family-section">
                                <h3>Eltern</h3>
                                <div class="family-list">
                                    ${father ? `
                                        <div class="family-member">
                                            <div class="family-member-avatar">
                                                ${this.renderPortraitImg(father)}
                                                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" style="display: none;">
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                </svg>
                                            </div>
                                            <a href="#person/${father.id}" class="family-member-link">
                                                <div class="family-member-name">${this.escapeHtml(formatShortName(father))}<span class="person-id"> #${this.escapeHtml(father.id)}</span></div>
                                                <div class="family-member-years">${this.formatYearRange(father)}</div>
                                            </a>
                                        </div>
                                    ` : ''}
                                    ${mother ? `
                                        <div class="family-member">
                                            <div class="family-member-avatar">
                                                ${this.renderPortraitImg(mother)}
                                                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" style="display: none;">
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                </svg>
                                            </div>
                                            <a href="#person/${mother.id}" class="family-member-link">
                                                <div class="family-member-name">${this.escapeHtml(formatShortName(mother))}<span class="person-id"> #${this.escapeHtml(mother.id)}</span></div>
                                                <div class="family-member-years">${this.formatYearRange(mother)}</div>
                                            </a>
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        ` : ''}
                        ${partner ? `
                            <div class="family-section">
                                <h3>(Ehe)partner</h3>
                                <div class="family-list">
                                    <div class="family-member">
                                        <div class="family-member-avatar">
                                            ${this.renderPortraitImg(partner)}
                                            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" style="display: none;">
                                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                            </svg>
                                        </div>
                                        <a href="#person/${partner.id}" class="family-member-link">
                                            <div class="family-member-name">${this.escapeHtml(formatShortName(partner))}<span class="person-id"> #${this.escapeHtml(partner.id)}</span></div>
                                            <div class="family-member-years">${this.formatYearRange(partner)}</div>
                                        </a>
                                    </div>
                                </div>
                            </div>
                        ` : ''}
                        ${children.length > 0 ? `
                            <div class="family-section">
                                <h3>Kinder</h3>
                                <div class="family-list">
                                    ${children.map(child => `
                                        <div class="family-member">
                                            <div class="family-member-avatar">
                                                ${this.renderPortraitImg(child)}
                                                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" style="display: none;">
                                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                </svg>
                                            </div>
                                            <a href="#person/${child.id}" class="family-member-link">
                                                <div class="family-member-name">${this.escapeHtml(formatShortName(child))}<span class="person-id"> #${this.escapeHtml(child.id)}</span></div>
                                                <div class="family-member-years">${this.formatYearRange(child)}</div>
                                            </a>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;

        // Add click handler for back button
        const backButton = this.container.querySelector('.person-detail-back');
        if (backButton) {
            backButton.addEventListener('click', () => {
                window.location.hash = '';
            });
        }

        // Add click handlers for breadcrumb and family member links
        this.container.querySelectorAll('.person-breadcrumb-link, .family-member-link, .timeline-person-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const href = (link as HTMLAnchorElement).href;
                const match = href.match(/#person\/(.+)$/);
                if (match) {
                    window.location.hash = `person/${match[1]}`;
                }
            });
        });

        this.container.querySelectorAll('.person-detail-map-btn').forEach(button => {
            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!this.person || !this.onShowOnMap) return;
                const placeType = (button as HTMLElement).dataset.placeType;
                if (placeType === 'birth' || placeType === 'death') {
                    this.onShowOnMap(this.person.id, placeType);
                }
            });
        });

        void this.loadPortraits();
        void this.checkSourceFiles();
    }

    private async loadPortraits() {
        if (!this.person) return;

        const img = this.container.querySelector('.person-detail-portrait') as HTMLImageElement | null;
        const toggle = this.container.querySelector('.person-detail-portrait-toggle') as HTMLButtonElement | null;
        if (!img) return;

        const filenames = getPortraitFilenames(this.person);
        let primaryUrl: string | null = null;
        let altUrl: string | null = null;

        if (
            filenames.primary?.startsWith('blob:') ||
            filenames.primary?.startsWith('http') ||
            filenames.primary?.startsWith('/')
        ) {
            primaryUrl = filenames.primary;
        } else if (filenames.primary) {
            primaryUrl = await dataSource.resolvePersonFile(this.person.id, filenames.primary);
        }

        if (
            filenames.alt &&
            !filenames.alt.startsWith('blob:') &&
            !filenames.alt.startsWith('http') &&
            !filenames.alt.startsWith('/')
        ) {
            altUrl = await dataSource.resolvePersonFile(this.person.id, filenames.alt);
        } else if (filenames.alt) {
            altUrl = filenames.alt;
        }

        if (!primaryUrl) return;

        const preferAlt = portraitAltManager.prefersAlt() && !!altUrl;
        img.dataset.portraitPrimary = primaryUrl;
        if (altUrl) {
            img.dataset.portraitAlt = altUrl;
        } else {
            delete img.dataset.portraitAlt;
        }

        if (preferAlt && altUrl) {
            img.dataset.fallbackSrc = primaryUrl;
            img.dataset.showing = 'alt';
            img.src = altUrl;
        } else {
            delete img.dataset.fallbackSrc;
            img.dataset.showing = 'primary';
            img.src = primaryUrl;
        }

        img.style.display = '';
        const camera = this.container.querySelector('.person-detail-image-camera-icon');
        if (camera instanceof HTMLElement) {
            camera.style.display = 'none';
        }

        if (!toggle || !altUrl) return;

        const syncToggleLabel = () => {
            const showingAlt = img.dataset.showing === 'alt';
            toggle.title = showingAlt ? 'Aufgewertet' : 'Original';
            toggle.setAttribute(
                'aria-label',
                showingAlt ? 'Aufgewertetes Foto anzeigen' : 'Originalfoto anzeigen'
            );
        };

        toggle.hidden = false;
        syncToggleLabel();
        toggle.addEventListener('click', () => {
            const showingAlt = img.dataset.showing === 'alt';
            const primarySrc = img.dataset.portraitPrimary;
            const altSrc = img.dataset.portraitAlt;
            if (!primarySrc || !altSrc) return;

            if (showingAlt) {
                delete img.dataset.fallbackSrc;
                img.src = primarySrc;
                img.dataset.showing = 'primary';
            } else {
                img.dataset.fallbackSrc = primarySrc;
                img.src = altSrc;
                img.dataset.showing = 'alt';
            }
            syncToggleLabel();
        });
    }

    private async checkSourceFiles() {
        const sourceItems = this.container.querySelectorAll('.source-item');

        for (const item of Array.from(sourceItems) as HTMLElement[]) {
            const filename = item.getAttribute('data-source-file');
            const personId = item.getAttribute('data-person-id');
            if (!filename || !personId) continue;

            const url = await dataSource.resolvePersonFile(personId, filename);
            if (!url) continue;

            const link = item.querySelector('.source-link') as HTMLAnchorElement | null;
            if (link) {
                link.href = url;
            }
            item.classList.add('visible');
        }
    }

    public getElement(): HTMLDivElement {
        return this.container;
    }
}

