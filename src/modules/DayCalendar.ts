import type { Person } from '../types/pedigree';
import { formatFullDate, getBirthYear, getDeathYear } from '../utils/personHelpers';

export type CalendarMode = 'birth' | 'death';

interface DayKey {
    month: number;
    day: number;
}

const MONTH_LABELS = [
    'Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun',
    'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez',
];

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function parseMonthDay(iso?: string): DayKey | null {
    if (!iso) return null;
    const match = iso.match(/^\d{4}-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const month = parseInt(match[1], 10);
    const day = parseInt(match[2], 10);
    if (month < 1 || month > 12 || day < 1 || day > DAYS_IN_MONTH[month - 1]) {
        return null;
    }
    return { month, day };
}

function dayKey(month: number, day: number): string {
    return `${month}-${day}`;
}

export class DayCalendar {
    private container: HTMLDivElement;
    private people: Person[];
    private mode: CalendarMode = 'birth';
    private gridElement: HTMLDivElement;
    private popupElement: HTMLDivElement;
    private modeBirthBtn: HTMLButtonElement;
    private modeDeathBtn: HTMLButtonElement;
    private hidePopupTimer: number | null = null;
    private onDocumentPointerDown: ((event: PointerEvent) => void) | null = null;

    constructor(people: Person[]) {
        this.people = people;
        this.container = document.createElement('div');
        this.container.className = 'day-calendar mode-birth';

        const header = document.createElement('div');
        header.className = 'day-calendar-header';

        const title = document.createElement('h1');
        title.className = 'day-calendar-title';
        title.textContent = 'Kalender';

        const modeSwitch = document.createElement('div');
        modeSwitch.className = 'day-calendar-mode';

        this.modeBirthBtn = document.createElement('button');
        this.modeBirthBtn.type = 'button';
        this.modeBirthBtn.className = 'day-calendar-mode-btn active';
        this.modeBirthBtn.textContent = 'Geburtstage';
        this.modeBirthBtn.addEventListener('click', () => this.setMode('birth'));

        this.modeDeathBtn = document.createElement('button');
        this.modeDeathBtn.type = 'button';
        this.modeDeathBtn.className = 'day-calendar-mode-btn';
        this.modeDeathBtn.textContent = 'Todestage';
        this.modeDeathBtn.addEventListener('click', () => this.setMode('death'));

        modeSwitch.appendChild(this.modeBirthBtn);
        modeSwitch.appendChild(this.modeDeathBtn);

        header.appendChild(title);
        header.appendChild(modeSwitch);

        this.gridElement = document.createElement('div');
        this.gridElement.className = 'day-calendar-grid-wrap';

        this.popupElement = document.createElement('div');
        this.popupElement.className = 'day-calendar-popup';
        this.popupElement.hidden = true;

        this.popupElement.addEventListener('pointerenter', () => this.cancelHidePopup());
        this.popupElement.addEventListener('pointerleave', () => this.scheduleHidePopup());

        this.onDocumentPointerDown = (event: PointerEvent) => {
            const target = event.target as Node | null;
            if (!target) return;
            if (this.popupElement.contains(target)) return;
            if (target instanceof Element && target.closest('.day-calendar-cell')) return;
            this.hidePopup();
        };
        document.addEventListener('pointerdown', this.onDocumentPointerDown);

        this.container.appendChild(header);
        this.container.appendChild(this.gridElement);
        this.container.appendChild(this.popupElement);

        this.renderGrid();
    }

    private setMode(mode: CalendarMode) {
        if (this.mode === mode) return;
        this.mode = mode;
        this.hidePopup();
        this.container.classList.toggle('mode-birth', mode === 'birth');
        this.container.classList.toggle('mode-death', mode === 'death');
        this.modeBirthBtn.classList.toggle('active', mode === 'birth');
        this.modeDeathBtn.classList.toggle('active', mode === 'death');
        this.renderGrid();
    }

    private getPeopleByDay(): Map<string, Person[]> {
        const map = new Map<string, Person[]>();

        for (const person of this.people) {
            const parsed = parseMonthDay(
                this.mode === 'birth' ? person.birthDate : person.deathDate
            );
            if (!parsed) continue;

            const key = dayKey(parsed.month, parsed.day);
            const list = map.get(key) || [];
            list.push(person);
            map.set(key, list);
        }

        for (const list of map.values()) {
            list.sort((a, b) => a.name.localeCompare(b.name, 'de'));
        }

        return map;
    }

    private formatYearRange(person: Person): string {
        const birth = getBirthYear(person) ?? '?';
        const death = getDeathYear(person);
        if (death) return `${birth}-${death}`;
        return `${birth}`;
    }

    private renderGrid() {
        const byDay = this.getPeopleByDay();
        let maxCount = 0;
        byDay.forEach((people) => {
            if (people.length > maxCount) maxCount = people.length;
        });

        const table = document.createElement('div');
        table.className = 'day-calendar-grid';
        table.setAttribute('role', 'grid');
        table.setAttribute(
            'aria-label',
            this.mode === 'birth' ? 'Geburtstagskalender' : 'Todestagkalender'
        );

        const headerRow = document.createElement('div');
        headerRow.className = 'day-calendar-row day-calendar-header-row';
        headerRow.appendChild(this.createCornerCell());
        for (let day = 1; day <= 31; day++) {
            const cell = document.createElement('div');
            cell.className = 'day-calendar-day-label';
            cell.textContent = String(day);
            headerRow.appendChild(cell);
        }
        table.appendChild(headerRow);

        for (let month = 1; month <= 12; month++) {
            const row = document.createElement('div');
            row.className = 'day-calendar-row';
            row.setAttribute('role', 'row');

            const monthLabel = document.createElement('div');
            monthLabel.className = 'day-calendar-month-label';
            monthLabel.textContent = MONTH_LABELS[month - 1];
            row.appendChild(monthLabel);

            const daysInMonth = DAYS_IN_MONTH[month - 1];
            for (let day = 1; day <= 31; day++) {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = 'day-calendar-cell';
                cell.setAttribute('role', 'gridcell');

                if (day > daysInMonth) {
                    cell.classList.add('invalid');
                    cell.disabled = true;
                    cell.tabIndex = -1;
                    row.appendChild(cell);
                    continue;
                }

                const key = dayKey(month, day);
                const people = byDay.get(key) || [];
                const count = people.length;
                const intensity = maxCount > 0 ? count / maxCount : 0;

                cell.style.setProperty('--heat', String(intensity));
                cell.classList.toggle('has-people', count > 0);
                cell.setAttribute(
                    'aria-label',
                    `${day}. ${MONTH_LABELS[month - 1]}${count > 0 ? `, ${count} Personen` : ''}`
                );

                if (count > 0) {
                    cell.dataset.count = String(count);
                    const show = () => this.showPopup(cell, { month, day }, people);
                    cell.addEventListener('pointerenter', show);
                    cell.addEventListener('focus', show);
                    cell.addEventListener('click', show);
                    cell.addEventListener('pointerleave', () => this.scheduleHidePopup());
                }

                row.appendChild(cell);
            }

            table.appendChild(row);
        }

        this.gridElement.innerHTML = '';
        this.gridElement.appendChild(table);
    }

    private createCornerCell(): HTMLDivElement {
        const cell = document.createElement('div');
        cell.className = 'day-calendar-month-label';
        cell.setAttribute('aria-hidden', 'true');
        return cell;
    }

    private showPopup(anchor: HTMLElement, day: DayKey, people: Person[]) {
        this.cancelHidePopup();

        const dateLabel = `${String(day.day).padStart(2, '0')}.${String(day.month).padStart(2, '0')}`;
        const modeLabel = this.mode === 'birth' ? 'Geburtstage' : 'Todestage';

        const listHtml = people.map((person) => {
            const exact = formatFullDate(
                this.mode === 'birth' ? person.birthDate : person.deathDate
            );
            return `
                <li>
                    <a href="#person/${person.id}" class="day-calendar-person-link">
                        <span class="day-calendar-person-name">${this.escapeHtml(person.name)}</span>
                        <span class="day-calendar-person-meta">
                            ${this.escapeHtml(exact || this.formatYearRange(person))}
                        </span>
                    </a>
                </li>
            `;
        }).join('');

        this.popupElement.innerHTML = `
            <div class="day-calendar-popup-title">${dateLabel}</div>
            <div class="day-calendar-popup-meta">${people.length} ${modeLabel}</div>
            <ul class="day-calendar-person-list">${listHtml}</ul>
        `;
        this.popupElement.hidden = false;
        this.positionPopup(anchor);
    }

    private positionPopup(anchor: HTMLElement) {
        const anchorRect = anchor.getBoundingClientRect();
        const containerRect = this.container.getBoundingClientRect();
        const popupWidth = Math.min(280, this.container.clientWidth - 24);

        this.popupElement.style.width = `${popupWidth}px`;
        this.popupElement.style.visibility = 'hidden';
        this.popupElement.hidden = false;

        const popupHeight = this.popupElement.offsetHeight;
        let left = anchorRect.left - containerRect.left + anchorRect.width / 2 - popupWidth / 2;
        let top = anchorRect.bottom - containerRect.top + 8;

        left = Math.max(12, Math.min(left, this.container.clientWidth - popupWidth - 12));

        const spaceBelow = containerRect.bottom - anchorRect.bottom;
        if (spaceBelow < popupHeight + 16 && anchorRect.top - containerRect.top > popupHeight + 16) {
            top = anchorRect.top - containerRect.top - popupHeight - 8;
        }

        this.popupElement.style.left = `${left}px`;
        this.popupElement.style.top = `${top}px`;
        this.popupElement.style.visibility = 'visible';
    }

    private scheduleHidePopup() {
        this.cancelHidePopup();
        this.hidePopupTimer = window.setTimeout(() => {
            this.hidePopup();
        }, 140);
    }

    private cancelHidePopup() {
        if (this.hidePopupTimer != null) {
            window.clearTimeout(this.hidePopupTimer);
            this.hidePopupTimer = null;
        }
    }

    private hidePopup() {
        this.cancelHidePopup();
        this.popupElement.hidden = true;
        this.popupElement.innerHTML = '';
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    public getElement(): HTMLDivElement {
        return this.container;
    }

    public destroy() {
        this.hidePopup();
        if (this.onDocumentPointerDown) {
            document.removeEventListener('pointerdown', this.onDocumentPointerDown);
            this.onDocumentPointerDown = null;
        }
        this.container.remove();
    }
}
