import type { Person } from '../types/pedigree';
import type { PlaceFilter } from './MapFilter';
import { getStandesamtForPlace } from '../data/standesaemter';
import { isPersonAlive } from '../utils/personHelpers';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface MapPersonMarker {
    person: Person;
    position: [number, number];
    place: string;
    popup: string;
    color: string;
    generation: number;
}

interface PlaceCluster {
    label: string;
    position: [number, number];
    people: MapPersonMarker[];
    color: string;
    minGeneration: number;
}

const UNKNOWN_STANDESAMT = 'Ohne Zuordnung';

interface MigrationSegment {
    person: Person;
    birthPos: [number, number];
    deathPos: [number, number];
    birthYear: number;
    deathYear: number;
    color: string;
    generation: number;
}

const CLUSTER_ZOOM_THRESHOLD = 11;
const TIMELINE_MS_PER_YEAR = 70;

export class PedigreeMap {
    private container: HTMLDivElement;
    private map: L.Map | null = null;
    private markers: L.Marker[] = [];
    private migrationLines: L.Polyline[] = [];
    private migrationArrowMarkers: L.Marker[] = [];
    private legendContainer: HTMLDivElement | null = null;
    private timelineContainer: HTMLDivElement | null = null;
    private timelineYearLabel: HTMLSpanElement | null = null;
    private timelineSlider: HTMLInputElement | null = null;
    private timelinePlayButton: HTMLButtonElement | null = null;
    private people: Person[];
    private rootPersonId: string;
    public placeFilter: PlaceFilter = 'birth';
    private personGenerations: Map<string, number> = new Map();
    private zoomHandler: (() => void) | null = null;
    private migrationSegments: MigrationSegment[] = [];
    private timelineMinYear = 1700;
    private timelineMaxYear = new Date().getFullYear();
    private currentTimelineYear = new Date().getFullYear();
    private isTimelinePlaying = false;
    private timelineTimer: number | null = null;

    constructor(people: Person[], rootPersonId: string) {
        this.people = people;
        this.rootPersonId = rootPersonId;
        this.container = document.createElement('div');
        this.container.className = 'map-container';
        this.container.style.position = 'relative';

        this.calculateGenerations();
    }

    private calculateGenerations() {
        const calculateGeneration = (personId: string, gen: number) => {
            this.personGenerations.set(personId, gen);

            const personIdNum = parseInt(personId);
            const fatherChildId = String(personIdNum * 2);
            const motherChildId = String(personIdNum * 2 + 1);

            if (this.people.find(p => p.id === fatherChildId)) {
                calculateGeneration(fatherChildId, gen + 1);
            }
            if (this.people.find(p => p.id === motherChildId)) {
                calculateGeneration(motherChildId, gen + 1);
            }
        };

        calculateGeneration(this.rootPersonId, 0);
    }

    private getGenerationColor(generation: number): string {
        const colors = [
            '#0891b2', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#9333ea',
            '#c026d3', '#db2777', '#e11d48', '#dc2626', '#ea580c', '#d97706',
            '#ca8a04', '#65a30d', '#16a34a', '#059669', '#0d9488', '#0891b2',
            '#0369a1', '#1d4ed8'
        ];

        if (generation >= colors.length) {
            const baseColor = colors[generation % colors.length];
            const cycle = Math.floor(generation / colors.length);
            const opacity = Math.max(0.3, 1 - (cycle * 0.2));
            return `${baseColor}${Math.floor(opacity * 255).toString(16).padStart(2, '0')}`;
        }

        return colors[generation];
    }

    private isDarkMode(): boolean {
        return document.documentElement.classList.contains('dark');
    }

    /** Stadia allows unauthenticated dark tiles on localhost only. */
    private canUseStadiaDarkTiles(): boolean {
        const host = window.location.hostname;
        return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    private buildLegend() {
        if (this.legendContainer && this.legendContainer.parentElement) {
            this.legendContainer.parentElement.removeChild(this.legendContainer);
        }

        const legend = document.createElement('div');
        legend.className = 'map-legend';

        const isDark = this.isDarkMode();

        legend.style.position = 'absolute';
        legend.style.left = '8px';
        legend.style.top = '50%';
        legend.style.transform = 'translateY(-50%)';
        legend.style.zIndex = '1000';
        legend.style.pointerEvents = 'none';
        legend.style.padding = '4px 8px';
        legend.style.borderRadius = '0';
        legend.style.background = 'transparent';
        legend.style.boxShadow = 'none';
        legend.style.maxHeight = '70%';
        legend.style.overflowY = 'auto';
        legend.style.fontSize = '11px';
        legend.style.color = isDark ? '#e5e7eb' : '#0f172a';

        const title = document.createElement('div');
        title.textContent = 'Generation';
        title.style.fontWeight = '600';
        title.style.marginBottom = '6px';
        legend.appendChild(title);

        let maxGeneration = 0;
        this.personGenerations.forEach(gen => {
            if (gen > maxGeneration) maxGeneration = gen;
        });

        for (let gen = 0; gen <= maxGeneration; gen++) {
            const row = document.createElement('div');
            row.style.display = 'flex';
            row.style.alignItems = 'center';
            row.style.gap = '6px';
            row.style.marginBottom = '2px';

            const colorBox = document.createElement('div');
            const color = this.getGenerationColor(gen);
            colorBox.style.width = '14px';
            colorBox.style.height = '14px';
            colorBox.style.borderRadius = '4px';
            colorBox.style.backgroundColor = color;
            colorBox.style.border = `1px solid ${isDark ? '#020617' : '#e5e7eb'}`;
            colorBox.style.boxShadow = `0 0 0 2px ${color}22`;

            const label = document.createElement('div');
            label.textContent = String(gen);

            row.appendChild(colorBox);
            row.appendChild(label);
            legend.appendChild(row);
        }

        this.container.appendChild(legend);
        this.legendContainer = legend;
    }

    private toRadians(degrees: number): number {
        return degrees * (Math.PI / 180);
    }

    private toDegrees(radians: number): number {
        return radians * (180 / Math.PI);
    }

    private calculateBearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
        const φ1 = this.toRadians(lat1);
        const φ2 = this.toRadians(lat2);
        const Δλ = this.toRadians(lng2 - lng1);

        const y = Math.sin(Δλ) * Math.cos(φ2);
        const x = Math.cos(φ1) * Math.sin(φ2) -
            Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

        const θ = Math.atan2(y, x);
        return (this.toDegrees(θ) + 360) % 360;
    }

    private interpolatePosition(
        start: [number, number],
        end: [number, number],
        progress: number
    ): [number, number] {
        const t = Math.min(1, Math.max(0, progress));
        return [
            start[0] + (end[0] - start[0]) * t,
            start[1] + (end[1] - start[1]) * t,
        ];
    }

    private createPersonMarkers(): MapPersonMarker[] {
        const mapMarkers: MapPersonMarker[] = [];

        this.people.forEach(person => {
            const generation = this.personGenerations.get(person.id) || 0;
            const color = this.getGenerationColor(generation);
            const useBirth =
                this.placeFilter === 'birth' ||
                this.placeFilter === 'stammbaum' ||
                this.placeFilter === 'standesamt';

            if (useBirth && person.birthLocation && person.birthLocation.lat !== 0) {
                const place = person.birthLocation.place?.trim() || 'Unbekannter Ort';
                mapMarkers.push({
                    person,
                    position: [person.birthLocation.lat, person.birthLocation.lng],
                    place,
                    popup: `${person.name} (${this.formatYearRange(person)})`,
                    color,
                    generation
                });
            }

            if (this.placeFilter === 'death' && person.deathLocation && person.deathLocation.lat !== 0) {
                const place = person.deathLocation.place?.trim() || 'Unbekannter Ort';
                mapMarkers.push({
                    person,
                    position: [person.deathLocation.lat, person.deathLocation.lng],
                    place,
                    popup: `${person.name} (${this.formatYearRange(person)})`,
                    color,
                    generation
                });
            }
        });

        mapMarkers.sort((a, b) => b.generation - a.generation);
        return mapMarkers;
    }

    private getClusterKey(marker: MapPersonMarker): string {
        if (this.placeFilter === 'standesamt') {
            return getStandesamtForPlace(marker.place) || UNKNOWN_STANDESAMT;
        }
        return marker.place || 'Unbekannter Ort';
    }

    private createPlaceClusters(markers: MapPersonMarker[]): PlaceCluster[] {
        const groups = new Map<string, MapPersonMarker[]>();

        markers.forEach(marker => {
            const key = this.getClusterKey(marker);
            const existing = groups.get(key) || [];
            existing.push(marker);
            groups.set(key, existing);
        });

        const clusters: PlaceCluster[] = [];

        groups.forEach((people, label) => {
            const lat = people.reduce((sum, item) => sum + item.position[0], 0) / people.length;
            const lng = people.reduce((sum, item) => sum + item.position[1], 0) / people.length;
            const minGeneration = Math.min(...people.map(item => item.generation));
            const color = this.getGenerationColor(minGeneration);

            clusters.push({
                label,
                position: [lat, lng],
                people: [...people].sort((a, b) => a.generation - b.generation),
                color,
                minGeneration,
            });
        });

        clusters.sort((a, b) => {
            if (a.label === UNKNOWN_STANDESAMT) return 1;
            if (b.label === UNKNOWN_STANDESAMT) return -1;
            return b.minGeneration - a.minGeneration;
        });
        return clusters;
    }

    private addIndividualMarkers(mapMarkers: MapPersonMarker[]) {
        if (!this.map) return;

        const isDark = this.isDarkMode();

        mapMarkers.forEach(marker => {
            const icon = L.divIcon({
                className: 'custom-div-icon',
                html: `
                    <div style="
                        background-color: ${marker.color};
                        width: 12px;
                        height: 12px;
                        border-radius: 50%;
                        border: 2px solid ${isDark ? '#1a1a1a' : '#ffffff'};
                        box-shadow: 0 0 0 2px ${marker.color}33, 0 0 8px ${marker.color}40;
                        transition: all 0.2s ease;
                    "></div>
                `,
                iconSize: [12, 12],
                iconAnchor: [6, 6]
            });

            const standesamt = this.placeFilter === 'standesamt'
                ? getStandesamtForPlace(marker.place) || UNKNOWN_STANDESAMT
                : null;
            const popupHtml = standesamt
                ? `<a href="#person/${marker.person.id}" class="map-person-link">${this.escapeHtml(marker.popup)}</a>
                   <div class="map-person-years">${this.escapeHtml(marker.place)} · ${this.escapeHtml(standesamt)}</div>`
                : `<a href="#person/${marker.person.id}" class="map-person-link">${this.escapeHtml(marker.popup)}</a>`;

            const leafletMarker = L.marker(marker.position, { icon })
                .addTo(this.map!)
                .bindPopup(popupHtml, { closeButton: false });

            this.markers.push(leafletMarker);
        });
    }

    private addClusterMarkers(clusters: PlaceCluster[]) {
        if (!this.map) return;

        const isDark = this.isDarkMode();

        clusters.forEach(cluster => {
            if (cluster.people.length === 1) {
                this.addIndividualMarkers(cluster.people);
                return;
            }

            const size = Math.min(42, 22 + cluster.people.length * 2);
            const icon = L.divIcon({
                className: 'place-cluster-icon',
                html: `
                    <div class="place-cluster-bubble" style="
                        --cluster-color: ${cluster.color};
                        width: ${size}px;
                        height: ${size}px;
                        border-color: ${isDark ? '#1a1a1a' : '#ffffff'};
                    ">
                        <span class="place-cluster-count">${cluster.people.length}</span>
                    </div>
                `,
                iconSize: [size, size],
                iconAnchor: [size / 2, size / 2]
            });

            const listHtml = cluster.people.map(item => {
                const placeHint = this.placeFilter === 'standesamt'
                    ? ` · ${this.escapeHtml(item.place)}`
                    : '';
                return `
                    <li>
                        <a href="#person/${item.person.id}" class="map-person-link">
                            ${this.escapeHtml(item.person.name)}
                            <span class="map-person-years">${this.escapeHtml(this.formatYearRange(item.person))}${placeHint}</span>
                        </a>
                    </li>
                `;
            }).join('');

            const placesInCluster = [...new Set(cluster.people.map(item => item.place))];
            const metaParts = [`${cluster.people.length} Personen`];
            if (this.placeFilter === 'standesamt' && placesInCluster.length > 0) {
                metaParts.push(`${placesInCluster.length} Ort${placesInCluster.length === 1 ? '' : 'e'}`);
            }

            const popupHtml = `
                <div class="place-cluster-popup">
                    <div class="place-cluster-popup-title">${this.escapeHtml(cluster.label)}</div>
                    <div class="place-cluster-popup-meta">${metaParts.join(' · ')}</div>
                    <ul class="place-cluster-popup-list">${listHtml}</ul>
                </div>
            `;

            const leafletMarker = L.marker(cluster.position, { icon })
                .addTo(this.map!)
                .bindPopup(popupHtml, { closeButton: true, maxWidth: 260 });

            this.markers.push(leafletMarker);
        });
    }

    private clearPointMarkers() {
        this.markers.forEach(marker => {
            this.map?.removeLayer(marker);
        });
        this.markers = [];
    }

    private usesPlaceClusters(): boolean {
        return this.placeFilter === 'birth'
            || this.placeFilter === 'death'
            || this.placeFilter === 'standesamt';
    }

    private renderPlaceMarkers() {
        if (!this.map) return;
        if (!this.usesPlaceClusters()) return;

        this.clearPointMarkers();

        const personMarkers = this.createPersonMarkers();
        const zoom = this.map.getZoom();

        // Standesamt view stays clustered even when zoomed in.
        if (this.placeFilter !== 'standesamt' && zoom >= CLUSTER_ZOOM_THRESHOLD) {
            this.addIndividualMarkers(personMarkers);
            return;
        }

        this.addClusterMarkers(this.createPlaceClusters(personMarkers));
    }

    private ensureZoomHandler() {
        if (!this.map || this.zoomHandler) return;

        this.zoomHandler = () => {
            if (this.usesPlaceClusters()) {
                this.renderPlaceMarkers();
            }
        };
        this.map.on('zoomend', this.zoomHandler);
    }

    public async initialize() {
        if (this.map) return;

        const mapMarkers = this.createPersonMarkers();

        const center: [number, number] = mapMarkers.length > 0
            ? [
                mapMarkers.reduce((sum, m) => sum + m.position[0], 0) / mapMarkers.length,
                mapMarkers.reduce((sum, m) => sum + m.position[1], 0) / mapMarkers.length
            ]
            : [51.1657, 10.4515];

        this.map = L.map(this.container).setView(center, 6);

        const isDark = this.isDarkMode();
        const useStadiaDark = isDark && this.canUseStadiaDarkTiles();
        this.container.classList.toggle('map-dark-filter', isDark && !useStadiaDark);

        const tileUrl = useStadiaDark
            ? 'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png'
            : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

        L.tileLayer(tileUrl, {
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
        }).addTo(this.map);

        this.buildLegend();
        this.buildTimelineControl();
        this.ensureZoomHandler();
        this.renderCurrentFilter();
    }

    private resolveMigrationYears(person: Person): { birthYear: number; deathYear: number } | null {
        const hasBirth = person.birthYear != null;
        const hasDeath = person.deathYear != null;

        if (!hasBirth && !hasDeath) return null;

        if (hasBirth && hasDeath) {
            return { birthYear: person.birthYear!, deathYear: person.deathYear! };
        }

        if (hasBirth) {
            return { birthYear: person.birthYear!, deathYear: person.birthYear! + 50 };
        }

        return { birthYear: person.deathYear! - 50, deathYear: person.deathYear! };
    }

    private collectMigrationSegments(): MigrationSegment[] {
        const segments: MigrationSegment[] = [];

        const sortedPeople = [...this.people].sort((a, b) => {
            const genA = this.personGenerations.get(a.id) || 0;
            const genB = this.personGenerations.get(b.id) || 0;
            return genB - genA;
        });

        sortedPeople.forEach(person => {
            if (person.id === '47') return;
            if (!person.birthLocation || !person.deathLocation) return;
            if (person.birthLocation.lat === 0 || person.deathLocation.lat === 0) return;

            const years = this.resolveMigrationYears(person);
            if (!years) return;

            const generation = this.personGenerations.get(person.id) || 0;
            segments.push({
                person,
                birthPos: [person.birthLocation.lat, person.birthLocation.lng],
                deathPos: [person.deathLocation.lat, person.deathLocation.lng],
                birthYear: years.birthYear,
                deathYear: years.deathYear,
                color: this.getGenerationColor(generation),
                generation,
            });
        });

        return segments;
    }

    private buildTimelineControl() {
        if (this.timelineContainer) return;

        const timeline = document.createElement('div');
        timeline.className = 'migration-timeline';

        const playButton = document.createElement('button');
        playButton.type = 'button';
        playButton.className = 'migration-timeline-play';
        playButton.setAttribute('aria-label', 'Abspielen');
        playButton.textContent = '▶';
        playButton.addEventListener('click', () => {
            if (this.isTimelinePlaying) {
                this.stopTimelinePlayback();
            } else {
                this.startTimelinePlayback();
            }
        });

        const yearLabel = document.createElement('span');
        yearLabel.className = 'migration-timeline-year';
        yearLabel.textContent = String(this.currentTimelineYear);

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'migration-timeline-slider';
        slider.min = String(this.timelineMinYear);
        slider.max = String(this.timelineMaxYear);
        slider.value = String(this.currentTimelineYear);
        slider.addEventListener('input', () => {
            this.stopTimelinePlayback();
            this.setTimelineYear(parseInt(slider.value, 10), true);
        });

        timeline.appendChild(playButton);
        timeline.appendChild(yearLabel);
        timeline.appendChild(slider);

        this.container.appendChild(timeline);

        // Prevent Leaflet from treating timeline interactions as map drag/zoom.
        L.DomEvent.disableClickPropagation(timeline);
        L.DomEvent.disableScrollPropagation(timeline);

        this.timelineContainer = timeline;
        this.timelinePlayButton = playButton;
        this.timelineYearLabel = yearLabel;
        this.timelineSlider = slider;
        this.setTimelineVisible(false);
    }

    private setTimelineVisible(visible: boolean) {
        this.timelineContainer?.classList.toggle('visible', visible);
    }

    private updateTimelineBoundsFromSegments() {
        if (this.migrationSegments.length === 0) {
            this.timelineMinYear = 1700;
            this.timelineMaxYear = new Date().getFullYear();
        } else {
            this.timelineMinYear = Math.min(...this.migrationSegments.map(s => s.birthYear));
            this.timelineMaxYear = Math.max(...this.migrationSegments.map(s => s.deathYear));
        }

        if (this.timelineSlider) {
            this.timelineSlider.min = String(this.timelineMinYear);
            this.timelineSlider.max = String(this.timelineMaxYear);
        }
    }

    private setTimelineYear(year: number, redraw: boolean) {
        this.currentTimelineYear = Math.min(this.timelineMaxYear, Math.max(this.timelineMinYear, year));

        if (this.timelineYearLabel) {
            this.timelineYearLabel.textContent = String(this.currentTimelineYear);
        }
        if (this.timelineSlider) {
            this.timelineSlider.value = String(this.currentTimelineYear);
        }

        if (redraw) {
            this.renderMigrationForYear(this.currentTimelineYear);
        }
    }

    private updatePlayButton() {
        if (!this.timelinePlayButton) return;
        this.timelinePlayButton.textContent = this.isTimelinePlaying ? '❚❚' : '▶';
        this.timelinePlayButton.setAttribute('aria-label', this.isTimelinePlaying ? 'Pause' : 'Abspielen');
    }

    private startTimelinePlayback() {
        if (this.migrationSegments.length === 0) return;

        if (this.currentTimelineYear >= this.timelineMaxYear) {
            this.setTimelineYear(this.timelineMinYear, true);
        }

        this.isTimelinePlaying = true;
        this.updatePlayButton();

        this.timelineTimer = window.setInterval(() => {
            if (this.currentTimelineYear >= this.timelineMaxYear) {
                this.stopTimelinePlayback();
                return;
            }
            this.setTimelineYear(this.currentTimelineYear + 1, true);
        }, TIMELINE_MS_PER_YEAR);
    }

    private stopTimelinePlayback() {
        this.isTimelinePlaying = false;
        this.updatePlayButton();
        if (this.timelineTimer != null) {
            window.clearInterval(this.timelineTimer);
            this.timelineTimer = null;
        }
    }

    private clearMigrationGraphics() {
        this.migrationLines.forEach(line => {
            this.map?.removeLayer(line);
        });
        this.migrationLines = [];

        this.migrationArrowMarkers.forEach(marker => {
            this.map?.removeLayer(marker);
        });
        this.migrationArrowMarkers = [];
    }

    private addMigrationArrow(from: [number, number], to: [number, number], color: string) {
        if (!this.map) return;

        const bearing = this.calculateBearing(from[0], from[1], to[0], to[1]);
        const arrowIcon = L.divIcon({
            className: 'migration-arrow-icon',
            html: `
                <div style="
                    width: 12px;
                    height: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transform: rotate(${bearing}deg);
                ">
                    <svg width="10" height="10" viewBox="0 0 10 10" style="display: block;">
                        <polygon points="5,0 10,10 5,7 0,10" fill="${color}" />
                    </svg>
                </div>
            `,
            iconSize: [12, 12],
            iconAnchor: [6, 6]
        });

        const arrowMarker = L.marker(to, { icon: arrowIcon }).addTo(this.map);
        this.migrationArrowMarkers.push(arrowMarker);
    }

    private renderMigrationForYear(year: number) {
        if (!this.map) return;

        this.clearMigrationGraphics();

        this.migrationSegments.forEach(segment => {
            // Only show living people so deceased migrations clear the map.
            if (year < segment.birthYear || year >= segment.deathYear) return;

            const lifespan = Math.max(1, segment.deathYear - segment.birthYear);
            const progress = (year - segment.birthYear) / lifespan;
            const endPos = this.interpolatePosition(segment.birthPos, segment.deathPos, progress);

            const line = L.polyline([segment.birthPos, endPos], {
                color: segment.color,
                weight: 1.2,
                opacity: 0.9
            }).addTo(this.map!);
            this.migrationLines.push(line);

            if (progress > 0.02) {
                this.addMigrationArrow(segment.birthPos, endPos, segment.color);
            }
        });
    }

    private findYearWithMostLivingPeople(): number {
        if (this.migrationSegments.length === 0) {
            return this.timelineMinYear;
        }

        let bestYear = this.timelineMinYear;
        let bestCount = -1;

        for (let year = this.timelineMinYear; year < this.timelineMaxYear; year++) {
            let count = 0;
            for (const segment of this.migrationSegments) {
                if (year >= segment.birthYear && year < segment.deathYear) {
                    count++;
                }
            }
            if (count > bestCount) {
                bestCount = count;
                bestYear = year;
            }
        }

        return bestYear;
    }

    private renderMigration() {
        this.stopTimelinePlayback();
        this.migrationSegments = this.collectMigrationSegments();
        this.updateTimelineBoundsFromSegments();
        this.setTimelineVisible(true);
        // Start where most people are alive; end year would be empty now that deceased clear.
        this.setTimelineYear(this.findYearWithMostLivingPeople(), true);
    }

    private findPerson(id: string): Person | undefined {
        return this.people.find(p => p.id === id);
    }

    private renderStammbaum() {
        if (!this.map) return;

        const sortedPeople = [...this.people].sort((a, b) => {
            const genA = this.personGenerations.get(a.id) || 0;
            const genB = this.personGenerations.get(b.id) || 0;
            return genB - genA;
        });

        sortedPeople.forEach(person => {
            if (!person.birthLocation || person.birthLocation.lat === 0) return;

            const childGeneration = this.personGenerations.get(person.id) || 0;
            const childColor = this.getGenerationColor(childGeneration);
            const childPos: [number, number] = [person.birthLocation.lat, person.birthLocation.lng];

            let father: Person | undefined;
            let mother: Person | undefined;

            if (person.parentIds) {
                if (person.parentIds.fatherId) {
                    father = this.findPerson(person.parentIds.fatherId);
                }
                if (person.parentIds.motherId) {
                    mother = this.findPerson(person.parentIds.motherId);
                }
            } else {
                const personIdNum = parseInt(person.id);
                father = this.findPerson(String(personIdNum * 2));
                mother = this.findPerson(String(personIdNum * 2 + 1));
            }

            if (father && father.birthLocation && father.birthLocation.lat !== 0) {
                const fatherPos: [number, number] = [father.birthLocation.lat, father.birthLocation.lng];
                const line = L.polyline([childPos, fatherPos], {
                    color: childColor,
                    weight: 1.2,
                    opacity: 0.9
                }).addTo(this.map!);
                this.migrationLines.push(line);
                this.addMigrationArrow(childPos, fatherPos, childColor);
            }

            if (mother && mother.birthLocation && mother.birthLocation.lat !== 0) {
                const motherPos: [number, number] = [mother.birthLocation.lat, mother.birthLocation.lng];
                const line = L.polyline([childPos, motherPos], {
                    color: childColor,
                    weight: 1.2,
                    opacity: 0.9
                }).addTo(this.map!);
                this.migrationLines.push(line);
                this.addMigrationArrow(childPos, motherPos, childColor);
            }
        });
    }

    private renderCurrentFilter() {
        if (!this.map) return;

        this.clearMarkers();
        this.stopTimelinePlayback();
        this.setTimelineVisible(false);

        if (this.placeFilter === 'migration') {
            this.renderMigration();
            return;
        }

        if (this.placeFilter === 'stammbaum') {
            this.addIndividualMarkers(this.createPersonMarkers());
            this.renderStammbaum();
            return;
        }

        this.renderPlaceMarkers();
    }

    public setPlaceFilter(filter: PlaceFilter) {
        this.placeFilter = filter;
        if (this.map) {
            this.renderCurrentFilter();
        }
    }

    private formatYearRange(person: Person): string {
        const birth = person.birthYear || '?';
        const alive = isPersonAlive(person);

        if (person.deathYear) {
            return `${birth}-${person.deathYear}`;
        } else if (alive) {
            return `${birth}-Heute`;
        } else if (person.birthYear) {
            return `${birth}-?`;
        }
        return '?';
    }

    private clearMarkers() {
        this.clearPointMarkers();
        this.clearMigrationGraphics();
    }

    public destroy() {
        this.stopTimelinePlayback();

        if (this.map && this.zoomHandler) {
            this.map.off('zoomend', this.zoomHandler);
            this.zoomHandler = null;
        }

        if (this.map) {
            this.map.remove();
            this.map = null;
        }
        this.markers = [];
        this.migrationLines = [];
        this.migrationArrowMarkers = [];

        if (this.legendContainer && this.legendContainer.parentElement) {
            this.legendContainer.parentElement.removeChild(this.legendContainer);
        }
        this.legendContainer = null;

        if (this.timelineContainer && this.timelineContainer.parentElement) {
            this.timelineContainer.parentElement.removeChild(this.timelineContainer);
        }
        this.timelineContainer = null;
        this.timelineYearLabel = null;
        this.timelineSlider = null;
        this.timelinePlayButton = null;
    }

    public zoomToPerson(person: Person) {
        if (!this.map) return;

        let location: { lat: number; lng: number } | null = null;

        if ((this.placeFilter === 'birth' || this.placeFilter === 'stammbaum' || this.placeFilter === 'standesamt') && person.birthLocation && person.birthLocation.lat !== 0) {
            location = person.birthLocation;
        } else if (this.placeFilter === 'death' && person.deathLocation && person.deathLocation.lat !== 0) {
            location = person.deathLocation;
        }

        if (!location) {
            if (person.birthLocation && person.birthLocation.lat !== 0) {
                location = person.birthLocation;
            } else if (person.deathLocation && person.deathLocation.lat !== 0) {
                location = person.deathLocation;
            }
        }

        if (location) {
            this.map.flyTo([location.lat, location.lng], Math.max(this.map.getZoom(), CLUSTER_ZOOM_THRESHOLD), {
                animate: true,
                duration: 1.0
            });
        }
    }

    public getElement(): HTMLDivElement {
        return this.container;
    }
}
