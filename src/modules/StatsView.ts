import type { Person } from '../types/pedigree';
import {
    ageAtDeath,
    ageAtKnownChildBirth,
    ageAtMarriage,
    formatFullDate,
    getBirthYear,
    getDeathYear,
    getKnownChild,
    getMarriageYear,
    getPersonGender,
    parsePersonName,
} from '../utils/personHelpers';

type StatsKind = 'age-at-death' | 'age-at-marriage' | 'age-at-child' | 'name-ranking';
type NameKind = 'first' | 'middle' | 'last';
type NameGenderFilter = 'all' | 'male' | 'female';

interface StatsOption {
    id: StatsKind;
    label: string;
}

const STATS_OPTIONS: StatsOption[] = [
    { id: 'age-at-death', label: 'Alter bei Tod' },
    { id: 'age-at-marriage', label: 'Heiratsalter' },
    { id: 'age-at-child', label: 'Alter bei Geburt des Kindes' },
    { id: 'name-ranking', label: 'Namensrangliste' },
];

interface NameRank {
    name: string;
    people: Person[];
}

interface AgeEntry {
    person: Person;
    age: number;
    meta: string;
}

interface AgeBin {
    start: number;
    end: number;
    label: string;
    people: AgeEntry[];
}

const DEATH_AGE_BIN_SIZE = 5;

function formatPersonLifespan(person: Person): string {
    const birthExact = formatFullDate(person.birthDate);
    const deathExact = formatFullDate(person.deathDate);
    if (birthExact && deathExact) return `${birthExact} – ${deathExact}`;

    const birthYear = getBirthYear(person);
    const deathYear = getDeathYear(person);
    return `${birthYear ?? '?'}–${deathYear ?? '?'}`;
}

function formatMarriageMeta(person: Person): string {
    const marriageExact = formatFullDate(person.marriageDate);
    if (marriageExact) return marriageExact;
    const marriageYear = getMarriageYear(person);
    return marriageYear != null ? String(marriageYear) : 'Hochzeit';
}

function formatChildBirthMeta(person: Person, people: Person[]): string {
    const child = getKnownChild(person, people);
    if (!child) return 'Kind';

    const childBirth =
        formatFullDate(child.birthDate) ??
        (getBirthYear(child) != null ? String(getBirthYear(child)) : '?');
    return `${child.name} · ${childBirth}`;
}

const NAME_YEAR_BIN_SIZE = 50;

interface NameYearAxis {
    firstStart: number;
    lastYear: number;
}

interface NameYearBin {
    start: number;
    end: number;
    label: string;
    people: Person[];
}

function getBirthYearExtent(people: Person[]): { min: number; max: number } | null {
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;

    for (const person of people) {
        const year = getBirthYear(person);
        if (year == null) continue;
        if (year < min) min = year;
        if (year > max) max = year;
    }

    if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
    return { min, max };
}

/** Shared 50-year axis from earliest to latest birth year in the current stats set. */
function buildNameYearAxis(people: Person[]): NameYearAxis | null {
    const extent = getBirthYearExtent(people);
    if (!extent) return null;

    return {
        firstStart: Math.floor(extent.min / NAME_YEAR_BIN_SIZE) * NAME_YEAR_BIN_SIZE,
        lastYear: extent.max,
    };
}

function buildNameYearBins(people: Person[], axis: NameYearAxis): NameYearBin[] {
    const bins: NameYearBin[] = [];

    for (
        let start = axis.firstStart;
        start <= axis.lastYear;
        start += NAME_YEAR_BIN_SIZE
    ) {
        const endExclusive = Math.min(start + NAME_YEAR_BIN_SIZE, axis.lastYear + 1);
        bins.push({
            start,
            end: endExclusive - 1,
            label: `${start}–${endExclusive - 1}`,
            people: [],
        });
    }

    for (const person of people) {
        const year = getBirthYear(person);
        if (year == null) continue;
        if (year < axis.firstStart || year > axis.lastYear) continue;

        const index = Math.min(
            bins.length - 1,
            Math.floor((year - axis.firstStart) / NAME_YEAR_BIN_SIZE)
        );
        bins[index].people.push(person);
    }

    bins.forEach((bin) => {
        bin.people.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    });

    return bins;
}

function buildNameRanking(people: Person[], kind: NameKind): NameRank[] {
    const groups = new Map<string, Person[]>();

    for (const person of people) {
        const parsed = parsePersonName(person.name);

        if (kind === 'middle') {
            // Each middle name counts on its own (Ilse and Frieda separately).
            for (const middle of parsed.middles) {
                const list = groups.get(middle) || [];
                if (!list.some((entry) => entry.id === person.id)) {
                    list.push(person);
                }
                groups.set(middle, list);
            }
            continue;
        }

        const value = kind === 'first' ? parsed.first : parsed.last;
        if (!value) continue;

        const list = groups.get(value) || [];
        list.push(person);
        groups.set(value, list);
    }

    const ranks: NameRank[] = [...groups.entries()].map(([name, group]) => ({
        name,
        people: [...group].sort((a, b) => a.name.localeCompare(b.name, 'de')),
    }));

    ranks.sort(
        (a, b) =>
            b.people.length - a.people.length ||
            a.name.localeCompare(b.name, 'de')
    );

    return ranks;
}

function buildAgeBins(entries: AgeEntry[], binSize = 1): AgeBin[] {
    if (entries.length === 0) return [];

    const sorted = [...entries].sort(
        (a, b) => a.age - b.age || a.person.name.localeCompare(b.person.name, 'de')
    );
    const minAge = sorted[0].age;
    const maxAge = sorted[sorted.length - 1].age;
    const bins: AgeBin[] = [];

    if (binSize <= 1) {
        for (let age = minAge; age <= maxAge; age++) {
            bins.push({
                start: age,
                end: age,
                label: String(age),
                people: [],
            });
        }

        for (const entry of sorted) {
            bins[entry.age - minAge].people.push(entry);
        }

        return bins;
    }

    const firstStart = Math.floor(minAge / binSize) * binSize;
    for (let start = firstStart; start <= maxAge; start += binSize) {
        const end = start + binSize - 1;
        bins.push({
            start,
            end,
            label: `${start}–${end}`,
            people: [],
        });
    }

    for (const entry of sorted) {
        const index = Math.floor((entry.age - firstStart) / binSize);
        bins[index].people.push(entry);
    }

    return bins;
}

function collectAgeAtDeath(people: Person[]): AgeEntry[] {
    const entries: AgeEntry[] = [];
    for (const person of people) {
        const age = ageAtDeath(person);
        if (age == null) continue;
        entries.push({
            person,
            age,
            meta: formatPersonLifespan(person),
        });
    }
    return entries;
}

function collectAgeAtMarriage(people: Person[]): AgeEntry[] {
    const entries: AgeEntry[] = [];
    for (const person of people) {
        const age = ageAtMarriage(person);
        if (age == null) continue;
        entries.push({
            person,
            age,
            meta: formatMarriageMeta(person),
        });
    }
    return entries;
}

function collectAgeAtChild(people: Person[]): AgeEntry[] {
    const entries: AgeEntry[] = [];
    for (const person of people) {
        const age = ageAtKnownChildBirth(person, people);
        if (age == null) continue;
        entries.push({
            person,
            age,
            meta: formatChildBirthMeta(person, people),
        });
    }
    return entries;
}

export class StatsView {
    private container: HTMLDivElement;
    private contentElement: HTMLDivElement;
    private popupElement: HTMLDivElement;
    private selectElement: HTMLSelectElement;
    private hidePopupTimer: number | null = null;
    private onDocumentPointerDown: ((event: PointerEvent) => void) | null = null;
    private people: Person[];
    private activeStats: StatsKind = 'age-at-death';
    private nameKind: NameKind = 'first';
    private nameGenderFilter: NameGenderFilter = 'all';
    private bins: AgeBin[] = [];
    private entries: AgeEntry[] = [];
    private nameRanks: NameRank[] = [];
    private nameYearAxis: NameYearAxis | null = null;

    constructor(people: Person[]) {
        this.people = people;

        this.container = document.createElement('div');
        this.container.className = 'stats-view';

        const header = document.createElement('div');
        header.className = 'stats-view-header';

        const titleRow = document.createElement('div');
        titleRow.className = 'stats-view-title-row';

        const title = document.createElement('h1');
        title.className = 'stats-view-title';
        title.textContent = 'Statistiken';

        this.selectElement = document.createElement('select');
        this.selectElement.className = 'stats-select';
        this.selectElement.setAttribute('aria-label', 'Statistik auswählen');

        for (const option of STATS_OPTIONS) {
            const element = document.createElement('option');
            element.value = option.id;
            element.textContent = option.label;
            this.selectElement.appendChild(element);
        }

        this.selectElement.value = this.activeStats;
        this.selectElement.addEventListener('change', () => {
            this.activeStats = this.selectElement.value as StatsKind;
            this.hidePopup();
            this.renderActiveStats();
        });

        titleRow.appendChild(title);
        titleRow.appendChild(this.selectElement);
        header.appendChild(titleRow);

        this.contentElement = document.createElement('div');
        this.contentElement.className = 'stats-content';

        this.popupElement = document.createElement('div');
        this.popupElement.className = 'stats-popup';
        this.popupElement.hidden = true;
        this.popupElement.addEventListener('pointerenter', () => this.cancelHidePopup());
        this.popupElement.addEventListener('pointerleave', () => this.scheduleHidePopup());

        this.onDocumentPointerDown = (event: PointerEvent) => {
            const target = event.target as Node | null;
            if (!target) return;
            if (this.popupElement.contains(target)) return;
            if (
                target instanceof Element &&
                (target.closest('.stats-bar') || target.closest('.stats-rank-row'))
            ) {
                return;
            }
            this.hidePopup();
        };
        document.addEventListener('pointerdown', this.onDocumentPointerDown);

        this.container.appendChild(header);
        this.container.appendChild(this.contentElement);
        this.container.appendChild(this.popupElement);

        this.renderActiveStats();
    }

    private renderActiveStats() {
        this.contentElement.innerHTML = '';

        switch (this.activeStats) {
            case 'age-at-death':
                this.renderAgeHistogram({
                    entries: collectAgeAtDeath(this.people),
                    binSize: DEATH_AGE_BIN_SIZE,
                    emptyText:
                        'Für ein Altershistogramm werden Geburts- und Sterbedaten benötigt.',
                    averageLabel: 'Ø Alter',
                    axisLabel: 'Alter in Jahren',
                });
                break;
            case 'age-at-marriage':
                this.renderAgeHistogram({
                    entries: collectAgeAtMarriage(this.people),
                    binSize: 1,
                    emptyText:
                        'Für das Heiratsalter werden Geburts- und Hochzeitsdaten benötigt.',
                    averageLabel: 'Ø Heiratsalter',
                    axisLabel: 'Alter bei Heirat',
                });
                break;
            case 'age-at-child':
                this.renderAgeHistogram({
                    entries: collectAgeAtChild(this.people),
                    binSize: 1,
                    emptyText:
                        'Für das Alter bei Geburt des Kindes werden Geburtsdaten von Eltern und dem bekannten Kind benötigt.',
                    averageLabel: 'Ø Alter',
                    axisLabel: 'Alter bei Geburt des Kindes',
                });
                break;
            case 'name-ranking':
                this.renderNameRanking();
                break;
            default:
                this.contentElement.innerHTML = `
                    <div class="stats-empty">Diese Statistik ist noch nicht verfügbar.</div>
                `;
        }
    }

    private renderNameRanking() {
        const filters = document.createElement('div');
        filters.className = 'stats-mode-row';

        const modeSwitch = document.createElement('div');
        modeSwitch.className = 'stats-mode';

        const modes: { id: NameKind; label: string }[] = [
            { id: 'first', label: 'Vornamen' },
            { id: 'middle', label: 'Zweitnamen' },
            { id: 'last', label: 'Nachnamen' },
        ];

        for (const mode of modes) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `stats-mode-btn${this.nameKind === mode.id ? ' active' : ''}`;
            button.textContent = mode.label;
            button.addEventListener('click', () => {
                if (this.nameKind === mode.id) return;
                this.nameKind = mode.id;
                this.hidePopup();
                this.renderActiveStats();
            });
            modeSwitch.appendChild(button);
        }

        const genderSwitch = document.createElement('div');
        genderSwitch.className = 'stats-mode';

        const genders: { id: NameGenderFilter; label: string }[] = [
            { id: 'all', label: 'Alle' },
            { id: 'male', label: 'Männlich' },
            { id: 'female', label: 'Weiblich' },
        ];

        for (const gender of genders) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `stats-mode-btn${this.nameGenderFilter === gender.id ? ' active' : ''}`;
            button.textContent = gender.label;
            button.addEventListener('click', () => {
                if (this.nameGenderFilter === gender.id) return;
                this.nameGenderFilter = gender.id;
                this.hidePopup();
                this.renderActiveStats();
            });
            genderSwitch.appendChild(button);
        }

        filters.appendChild(modeSwitch);
        filters.appendChild(genderSwitch);
        this.contentElement.appendChild(filters);

        const filteredPeople =
            this.nameGenderFilter === 'all'
                ? this.people
                : this.people.filter(
                      (person) => getPersonGender(person.id) === this.nameGenderFilter
                  );

        this.nameRanks = buildNameRanking(filteredPeople, this.nameKind);
        this.nameYearAxis = buildNameYearAxis(filteredPeople);

        if (this.nameRanks.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'stats-empty';
            empty.textContent =
                this.nameKind === 'middle'
                    ? 'Keine Zweitnamen gefunden.'
                    : 'Keine auswertbaren Namen gefunden.';
            this.contentElement.appendChild(empty);
            return;
        }

        const uniqueNames = this.nameRanks.length;
        const totalMentions = this.nameRanks.reduce((sum, rank) => sum + rank.people.length, 0);
        const topName = this.nameRanks[0];

        const summary = document.createElement('div');
        summary.className = 'stats-summary';
        summary.innerHTML = `
            <div class="stats-summary-item">
                <div class="stats-summary-value">${uniqueNames}</div>
                <div class="stats-summary-label">Unterschiedliche Namen</div>
            </div>
            <div class="stats-summary-item">
                <div class="stats-summary-value">${totalMentions}</div>
                <div class="stats-summary-label">Einträge</div>
            </div>
            <div class="stats-summary-item">
                <div class="stats-summary-value">${this.escapeHtml(topName.name)}</div>
                <div class="stats-summary-label">Häufigster (${topName.people.length}×)</div>
            </div>
        `;
        this.contentElement.appendChild(summary);

        const maxCount = Math.max(...this.nameRanks.map((rank) => rank.people.length), 1);
        const list = document.createElement('div');
        list.className = 'stats-rank-list';

        this.nameRanks.forEach((rank, index) => {
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'stats-rank-row';
            row.style.setProperty('--rank-width', `${(rank.people.length / maxCount) * 100}%`);
            row.style.animationDelay = `${Math.min(index, 24) * 20}ms`;
            row.title = `${rank.name} · ${rank.people.length} Person${rank.people.length === 1 ? '' : 'en'}`;

            row.innerHTML = `
                <div class="stats-rank-index">${index + 1}</div>
                <div class="stats-rank-main">
                    <div class="stats-rank-bar" aria-hidden="true"></div>
                    <div class="stats-rank-meta">
                        <span class="stats-rank-name">${this.escapeHtml(rank.name)}</span>
                        <span class="stats-rank-count">${rank.people.length}</span>
                    </div>
                </div>
            `;

            const show = () => this.showNamePopup(row, rank);
            row.addEventListener('pointerenter', show);
            row.addEventListener('focus', show);
            row.addEventListener('click', show);
            row.addEventListener('pointerleave', () => this.scheduleHidePopup());

            list.appendChild(row);
        });

        this.contentElement.appendChild(list);
    }

    private showNamePopup(anchor: HTMLElement, rank: NameRank) {
        this.cancelHidePopup();

        const yearBins = this.nameYearAxis
            ? buildNameYearBins(rank.people, this.nameYearAxis)
            : [];
        const maxBinCount = Math.max(...yearBins.map((bin) => bin.people.length), 1);
        const undatedCount = rank.people.filter((person) => getBirthYear(person) == null).length;

        const timelineHtml =
            yearBins.length > 0
                ? `
            <div class="stats-name-timeline">
                <div class="stats-name-timeline-plot">
                    ${yearBins
                        .map((bin) => {
                            const height =
                                bin.people.length > 0
                                    ? Math.max((bin.people.length / maxBinCount) * 100, 8)
                                    : 0;
                            return `
                        <div class="stats-name-timeline-column" title="${this.escapeHtml(bin.label)} · ${bin.people.length}">
                            <div class="stats-name-timeline-count">${bin.people.length > 0 ? bin.people.length : ''}</div>
                            <div class="stats-name-timeline-track">
                                <div class="stats-name-timeline-bar${bin.people.length === 0 ? ' empty' : ''}" style="--bar-height: ${height}%"></div>
                            </div>
                            <div class="stats-name-timeline-label">${bin.start}</div>
                        </div>
                    `;
                        })
                        .join('')}
                </div>
            </div>
        `
                : `<div class="stats-name-timeline-empty">Keine Geburtsjahre für ein Zeitdiagramm.</div>`;

        const listHtml = rank.people.map((person) => `
            <li>
                <a href="#person/${person.id}" class="stats-person-link">
                    <span class="stats-person-name">${this.escapeHtml(person.name)}</span>
                    <span class="stats-person-meta">
                        ${this.escapeHtml(formatPersonLifespan(person))}
                    </span>
                </a>
            </li>
        `).join('');

        this.popupElement.classList.add('stats-popup-name');
        this.popupElement.innerHTML = `
            <div class="stats-popup-title">${this.escapeHtml(rank.name)}</div>
            <div class="stats-popup-meta">${rank.people.length} Person${rank.people.length === 1 ? '' : 'en'}${undatedCount > 0 ? ` · ${undatedCount} ohne Geburtsjahr` : ''}</div>
            ${timelineHtml}
            <ul class="stats-person-list">${listHtml}</ul>
        `;
        this.popupElement.hidden = false;
        this.positionPopup(anchor);
    }

    private renderAgeHistogram(options: {
        entries: AgeEntry[];
        binSize: number;
        emptyText: string;
        averageLabel: string;
        axisLabel: string;
    }) {
        this.entries = [...options.entries].sort(
            (a, b) => a.age - b.age || a.person.name.localeCompare(b.person.name, 'de')
        );
        this.bins = buildAgeBins(this.entries, options.binSize);

        if (this.bins.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'stats-empty';
            empty.textContent = options.emptyText;
            this.contentElement.appendChild(empty);
            return;
        }

        const maxCount = Math.max(...this.bins.map((bin) => bin.people.length), 1);
        const average =
            this.entries.reduce((sum, entry) => sum + entry.age, 0) / this.entries.length;
        const median = this.entries[Math.floor((this.entries.length - 1) / 2)].age;

        const summary = document.createElement('div');
        summary.className = 'stats-summary';
        summary.innerHTML = `
            <div class="stats-summary-item">
                <div class="stats-summary-value">${this.entries.length}</div>
                <div class="stats-summary-label">Personen</div>
            </div>
            <div class="stats-summary-item">
                <div class="stats-summary-value">${average.toFixed(1)}</div>
                <div class="stats-summary-label">${this.escapeHtml(options.averageLabel)}</div>
            </div>
            <div class="stats-summary-item">
                <div class="stats-summary-value">${median}</div>
                <div class="stats-summary-label">Median</div>
            </div>
        `;
        this.contentElement.appendChild(summary);

        const plotCard = document.createElement('div');
        plotCard.className = 'stats-chart-card';

        const plot = document.createElement('div');
        plot.className = 'stats-chart-plot';

        const guides = document.createElement('div');
        guides.className = 'stats-chart-guides';
        guides.setAttribute('aria-hidden', 'true');
        for (let i = 1; i <= 4; i++) {
            const guide = document.createElement('div');
            guide.className = 'stats-chart-guide';
            guide.style.bottom = `${(i / 4) * 100}%`;
            guides.appendChild(guide);
        }
        plot.appendChild(guides);

        const bars = document.createElement('div');
        bars.className = 'stats-chart-bars';

        this.bins.forEach((bin, index) => {
            const column = document.createElement('div');
            column.className = 'stats-bar-column';

            const barTrack = document.createElement('div');
            barTrack.className = 'stats-bar-track';

            const bar = document.createElement('button');
            bar.type = 'button';
            bar.className = 'stats-bar';
            bar.disabled = bin.people.length === 0;
            const height = (bin.people.length / maxCount) * 100;
            bar.style.setProperty('--bar-height', `${bin.people.length > 0 ? Math.max(height, 3) : 0}%`);
            bar.style.animationDelay = `${index * 35}ms`;
            bar.title = `${bin.label} Jahre · ${bin.people.length} Person${bin.people.length === 1 ? '' : 'en'}`;
            bar.setAttribute(
                'aria-label',
                `${bin.label} Jahre, ${bin.people.length} Personen`
            );

            if (bin.people.length > 0) {
                const show = () => this.showPopup(bar, bin);
                bar.addEventListener('pointerenter', show);
                bar.addEventListener('focus', show);
                bar.addEventListener('click', show);
                bar.addEventListener('pointerleave', () => this.scheduleHidePopup());
            }

            const count = document.createElement('div');
            count.className = 'stats-bar-count';
            count.textContent = bin.people.length > 0 ? String(bin.people.length) : '';

            const label = document.createElement('div');
            label.className = 'stats-bar-label';
            label.textContent = options.binSize <= 1 ? bin.label : String(bin.start);

            barTrack.appendChild(bar);
            column.appendChild(count);
            column.appendChild(barTrack);
            column.appendChild(label);
            bars.appendChild(column);
        });

        plot.appendChild(bars);

        const axis = document.createElement('div');
        axis.className = 'stats-chart-axis';
        axis.textContent = options.axisLabel;

        plotCard.appendChild(plot);
        plotCard.appendChild(axis);
        this.contentElement.appendChild(plotCard);
    }

    private showPopup(anchor: HTMLElement, bin: AgeBin) {
        this.cancelHidePopup();

        const listHtml = bin.people.map(({ person, age, meta }) => `
            <li>
                <a href="#person/${person.id}" class="stats-person-link">
                    <span class="stats-person-name">${this.escapeHtml(person.name)}</span>
                    <span class="stats-person-meta">
                        ${age} Jahre · ${this.escapeHtml(meta)}
                    </span>
                </a>
            </li>
        `).join('');

        this.popupElement.classList.remove('stats-popup-name');
        this.popupElement.innerHTML = `
            <div class="stats-popup-title">${bin.label} Jahre</div>
            <div class="stats-popup-meta">${bin.people.length} Person${bin.people.length === 1 ? '' : 'en'}</div>
            <ul class="stats-person-list">${listHtml}</ul>
        `;
        this.popupElement.hidden = false;
        this.positionPopup(anchor);
    }

    private positionPopup(anchor: HTMLElement) {
        const anchorRect = anchor.getBoundingClientRect();
        const margin = 12;
        const gap = 10;

        this.popupElement.style.visibility = 'hidden';
        this.popupElement.hidden = false;

        const popupWidth = this.popupElement.offsetWidth;
        const popupHeight = this.popupElement.offsetHeight;

        let left = anchorRect.left + anchorRect.width / 2 - popupWidth / 2;
        left = Math.max(margin, Math.min(left, window.innerWidth - popupWidth - margin));

        const aboveTop = anchorRect.top - popupHeight - gap;
        const belowTop = anchorRect.bottom + gap;
        let top = aboveTop >= margin ? aboveTop : belowTop;
        top = Math.max(margin, Math.min(top, window.innerHeight - popupHeight - margin));

        this.popupElement.style.left = `${left}px`;
        this.popupElement.style.top = `${top}px`;
        this.popupElement.style.visibility = 'visible';
    }

    private scheduleHidePopup() {
        this.cancelHidePopup();
        this.hidePopupTimer = window.setTimeout(() => this.hidePopup(), 140);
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
        this.popupElement.classList.remove('stats-popup-name');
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
