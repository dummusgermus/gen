import { dataSource } from './data/DataSource';
import type { Person } from './types/pedigree';
import { DraggableContainer } from './modules/DraggableContainer';
import { PedigreeTree } from './modules/PedigreeTree';
import { SearchBar } from './modules/SearchBar';
import { MapToggle } from './modules/MapToggle';
import { PedigreeMap } from './modules/PedigreeMap';
import { MapFilter } from './modules/MapFilter';
import type { PlaceFilter } from './modules/MapFilter';
import { ThemeToggle } from './modules/ThemeToggle';
import { themeManager } from './modules/ThemeManager';
import { PersonDetail } from './modules/PersonDetail';
import type { PlaceFocusType } from './modules/PersonDetail';
import { DebugSidebar } from './modules/DebugSidebar';
import { HotkeyHelp } from './modules/HotkeyHelp';
import { CalendarToggle } from './modules/CalendarToggle';
import { DayCalendar } from './modules/DayCalendar';
import { StatsToggle } from './modules/StatsToggle';
import { StatsView } from './modules/StatsView';
import './modules/PortraitAltManager';

export class App {
    private appContainer: HTMLDivElement;
    private mainContent: HTMLDivElement;
    private people: Person[];
    private draggableContainer: DraggableContainer | null = null;
    private pedigreeTree: PedigreeTree | null = null;
    private searchBar: SearchBar;
    private mapToggle: MapToggle;
    private calendarToggle: CalendarToggle;
    private statsToggle: StatsToggle;
    private pedigreeMap: PedigreeMap | null = null;
    private mapFilter: MapFilter | null = null;
    private dayCalendar: DayCalendar | null = null;
    private statsView: StatsView | null = null;
    private themeToggle: ThemeToggle;
    private personDetail: PersonDetail;
    private debugSidebar: DebugSidebar;
    private hotkeyHelp: HotkeyHelp;
    private isMapView: boolean = false;
    private isCalendarView: boolean = false;
    private isStatsView: boolean = false;
    private selectedPersonId?: string;
    private expandedNodes: Set<string> = new Set();
    private nodeElements: Map<string, HTMLDivElement> = new Map();
    private currentView: 'tree' | 'map' | 'person' | 'calendar' | 'stats' = 'tree';
    private pendingMapFocus: { personId: string; placeType: PlaceFocusType } | null = null;

    constructor(container: HTMLElement, onDisconnectData?: () => void) {
        this.appContainer = container as HTMLDivElement;
        this.appContainer.className = 'app-container';
        this.people = dataSource.getPeople();

        // Main content area
        this.mainContent = document.createElement('div');
        this.mainContent.className = 'main-content';
        this.appContainer.appendChild(this.mainContent);

        // Search bar
        this.searchBar = new SearchBar(this.people, (person: Person) => {
            this.handlePersonSelect(person);
        });

        const searchContainer = document.createElement('div');
        searchContainer.className = 'overlay-top-center';
        searchContainer.appendChild(this.searchBar.getElement());
        this.appContainer.appendChild(searchContainer);

        // Map toggle
        this.mapToggle = new MapToggle(() => {
            this.toggleMapView();
        });

        // Calendar toggle
        this.calendarToggle = new CalendarToggle(() => {
            this.toggleCalendarView();
        });

        // Stats toggle
        this.statsToggle = new StatsToggle(() => {
            this.toggleStatsView();
        });

        // Theme toggle
        this.themeToggle = new ThemeToggle();

        // Person detail view
        this.personDetail = new PersonDetail((personId, placeType) => {
            this.showLocationOnMap(personId, placeType);
        });

        // Debug sidebar (toggle with X)
        this.debugSidebar = new DebugSidebar({
            onDataChanged: () => {
                window.location.reload();
            },
            onDisconnect: () => {
                onDisconnectData?.();
            },
        });
        this.appContainer.appendChild(this.debugSidebar.getElement());

        // Hotkey help (visible in debug mode)
        this.hotkeyHelp = new HotkeyHelp();
        this.appContainer.appendChild(this.hotkeyHelp.getElement());

        // Handle hash-based routing
        window.addEventListener('hashchange', () => {
            this.handleRoute();
        });
        
        // Initial route handling
        this.handleRoute();

        // Create toggle container with control buttons
        const toggleContainer = document.createElement('div');
        toggleContainer.className = 'overlay-top-right';
        toggleContainer.style.display = 'flex';
        toggleContainer.style.gap = '8px';

        toggleContainer.appendChild(this.themeToggle.getElement());
        toggleContainer.appendChild(this.statsToggle.getElement());
        toggleContainer.appendChild(this.calendarToggle.getElement());
        toggleContainer.appendChild(this.mapToggle.getElement());

        this.appContainer.appendChild(toggleContainer);

        // Subscribe to theme changes for map updates
        themeManager.subscribe(() => {
            if (this.pedigreeMap && this.isMapView && this.mapFilter) {
                // Get current filter before destroying
                const currentFilter = this.pedigreeMap.placeFilter || 'birth';
                // Reinitialize map to apply new theme
                this.pedigreeMap.destroy();
                // Create new map instance with current filter
                this.pedigreeMap = new PedigreeMap(this.people, '1');
                this.pedigreeMap.setPlaceFilter(currentFilter);
                // Update filter UI
                this.mapFilter.setValue(currentFilter);
                // Rebuild the map view
                const mapElement = this.pedigreeMap.getElement();
                const filterElement = this.mapFilter.getElement();
                
                this.mainContent.innerHTML = '';
                this.mainContent.appendChild(mapElement);
                
                const filterContainer = document.createElement('div');
                filterContainer.appendChild(filterElement);
                this.mainContent.appendChild(filterContainer);
                
                setTimeout(() => {
                    if (this.pedigreeMap) {
                        this.pedigreeMap.initialize();
                    }
                }, 0);
            }
        });

        // Initialize based on current route
        this.handleRoute();
    }

    private handleRoute() {
        const hash = window.location.hash;
        const match = hash.match(/#person\/(.+)$/);
        
        if (match) {
            // Show person detail page
            this.showPersonDetail(match[1]);
        } else {
            // Show tree/map/calendar/stats view
            const wasPersonView = this.currentView === 'person';
            this.currentView = this.isStatsView
                ? 'stats'
                : this.isCalendarView
                    ? 'calendar'
                    : this.isMapView
                        ? 'map'
                        : 'tree';

            // Only initialize if we're switching from person view or if nothing is initialized
            if (
                wasPersonView ||
                this.pendingMapFocus ||
                (!this.pedigreeTree && !this.pedigreeMap && !this.dayCalendar && !this.statsView)
            ) {
                if (this.isStatsView) {
                    this.initializeStatsView();
                } else if (this.isCalendarView) {
                    this.initializeCalendarView();
                } else if (this.isMapView) {
                    this.initializeMapView();
                } else {
                    this.initializeTreeView();
                }
            }
        }
    }

    private deactivateOverlayViews() {
        this.isMapView = false;
        this.isCalendarView = false;
        this.isStatsView = false;
        this.mapToggle.setMapView(false);
        this.calendarToggle.setCalendarView(false);
        this.statsToggle.setStatsView(false);
    }

    private showLocationOnMap(personId: string, placeType: PlaceFocusType) {
        this.pendingMapFocus = { personId, placeType };
        this.selectedPersonId = personId;
        this.deactivateOverlayViews();
        this.isMapView = true;
        this.mapToggle.setMapView(true);

        if (window.location.hash.startsWith('#person')) {
            window.location.hash = '';
            return;
        }

        this.initializeMapView();
    }

    private showPersonDetail(personId: string) {
        this.currentView = 'person';
        
        // Clear main content
        this.mainContent.innerHTML = '';
        
        // Show person detail
        this.personDetail.showPerson(personId);
        this.mainContent.appendChild(this.personDetail.getElement());
    }

    private clearSecondaryViews() {
        this.pedigreeMap?.destroy();
        this.pedigreeMap = null;
        this.mapFilter = null;
        this.dayCalendar?.destroy();
        this.dayCalendar = null;
        this.statsView?.destroy();
        this.statsView = null;
        this.draggableContainer?.destroy();
        this.draggableContainer = null;
        this.pedigreeTree = null;
    }

    private initializeTreeView() {
        if (this.isMapView || this.isCalendarView || this.isStatsView) return;

        this.clearSecondaryViews();

        // Clear existing content
        this.mainContent.innerHTML = '';

        // Create draggable container
        const dragContainer = document.createElement('div');
        dragContainer.className = 'draggable-container';
        this.draggableContainer = new DraggableContainer(dragContainer);

        // Create pedigree tree
        this.pedigreeTree = new PedigreeTree({
            people: this.people,
            rootPersonId: '1',
            generations: 4,
            selectedPersonId: this.selectedPersonId,
            expandedNodes: this.expandedNodes,
            onNodeRef: (id: string, element: HTMLDivElement) => {
                this.nodeElements.set(id, element);
            },
            onNodeExpand: (nodeId: string) => {
                this.handleNodeExpand(nodeId);
            },
            getScale: () => this.draggableContainer?.getScale() || 1
        });

        // Don't redraw edges on zoom - they scale automatically with the CSS transform
        // Edges will only be redrawn when tree structure changes (expand/collapse/update)

        this.draggableContainer.getContentElement().appendChild(this.pedigreeTree.getElement());
        this.mainContent.appendChild(dragContainer);
    }

    private initializeMapView() {
        if (!this.isMapView) return;

        this.clearSecondaryViews();

        // Clear existing content
        this.mainContent.innerHTML = '';

        const initialFilter: PlaceFilter =
            this.pendingMapFocus?.placeType === 'death' ? 'death' : 'birth';

        // Create map
        this.pedigreeMap = new PedigreeMap(this.people, '1');
        this.pedigreeMap.setPlaceFilter(initialFilter);
        this.mainContent.appendChild(this.pedigreeMap.getElement());

        // Create map filter
        this.mapFilter = new MapFilter(initialFilter, (filter: PlaceFilter) => {
            this.pedigreeMap?.setPlaceFilter(filter);
        });

        const filterContainer = document.createElement('div');
        filterContainer.appendChild(this.mapFilter.getElement());
        this.mainContent.appendChild(filterContainer);

        // Initialize map after DOM is updated, then apply optional focus from person detail
        setTimeout(() => {
            void this.pedigreeMap?.initialize().then(() => {
                this.applyPendingMapFocus();
            });
        }, 0);
    }

    private initializeCalendarView() {
        if (!this.isCalendarView) return;

        this.clearSecondaryViews();
        this.mainContent.innerHTML = '';

        this.dayCalendar = new DayCalendar(this.people);
        this.mainContent.appendChild(this.dayCalendar.getElement());
        this.currentView = 'calendar';
    }

    private initializeStatsView() {
        if (!this.isStatsView) return;

        this.clearSecondaryViews();
        this.mainContent.innerHTML = '';

        this.statsView = new StatsView(this.people);
        this.mainContent.appendChild(this.statsView.getElement());
        this.currentView = 'stats';
    }

    private applyPendingMapFocus() {
        const focus = this.pendingMapFocus;
        if (!focus || !this.pedigreeMap) return;

        this.pendingMapFocus = null;
        const person = this.people.find((entry) => entry.id === focus.personId);
        if (!person) return;

        const filter: PlaceFilter = focus.placeType === 'death' ? 'death' : 'birth';
        this.pedigreeMap.setPlaceFilter(filter);
        this.mapFilter?.setValue(filter);
        this.pedigreeMap.zoomToPerson(person);
    }

    private toggleMapView() {
        this.isMapView = !this.isMapView;
        this.mapToggle.setMapView(this.isMapView);

        if (this.isMapView) {
            this.isCalendarView = false;
            this.isStatsView = false;
            this.calendarToggle.setCalendarView(false);
            this.statsToggle.setStatsView(false);
            this.initializeMapView();
        } else if (!this.isCalendarView && !this.isStatsView) {
            this.initializeTreeView();
        }
    }

    private toggleCalendarView() {
        this.isCalendarView = !this.isCalendarView;
        this.calendarToggle.setCalendarView(this.isCalendarView);

        if (this.isCalendarView) {
            this.isMapView = false;
            this.isStatsView = false;
            this.mapToggle.setMapView(false);
            this.statsToggle.setStatsView(false);
            if (window.location.hash.startsWith('#person')) {
                window.location.hash = '';
                return;
            }
            this.initializeCalendarView();
        } else if (!this.isMapView && !this.isStatsView) {
            this.initializeTreeView();
        }
    }

    private toggleStatsView() {
        this.isStatsView = !this.isStatsView;
        this.statsToggle.setStatsView(this.isStatsView);

        if (this.isStatsView) {
            this.isMapView = false;
            this.isCalendarView = false;
            this.mapToggle.setMapView(false);
            this.calendarToggle.setCalendarView(false);
            if (window.location.hash.startsWith('#person')) {
                window.location.hash = '';
                return;
            }
            this.initializeStatsView();
        } else if (!this.isMapView && !this.isCalendarView) {
            this.initializeTreeView();
        }
    }

    private handlePersonSelect(person: Person) {
        this.selectedPersonId = person.id;
        
        if (this.isMapView && this.pedigreeMap) {
            // In map view: zoom to person's location if they have coordinates
            this.pedigreeMap.zoomToPerson(person);
        } else if (!this.isMapView && this.pedigreeTree && this.draggableContainer) {
            // In tree view: find path from root to target person and expand necessary nodes
            this.expandToRevealPerson(person.id, () => {
                // After expansion, find and center on the person
                const element = this.nodeElements.get(person.id);
                if (element) {
                    this.draggableContainer?.getRef().centerOnElement(element);
                }
                
                // Update tree selection
                if (this.pedigreeTree) {
                    this.pedigreeTree.update(this.selectedPersonId, this.expandedNodes);
                }
            });
        } else {
            // Update tree selection without expansion
            if (this.pedigreeTree) {
                this.pedigreeTree.update(this.selectedPersonId, this.expandedNodes);
            }
        }
    }

    private findPathToPerson(targetId: string): string[] {
        // Build a map of person ID to Person for quick lookup
        const personMap = new Map<string, Person>();
        this.people.forEach(p => personMap.set(p.id, p));

        // Check if target exists
        const target = personMap.get(targetId);
        if (!target) {
            console.log('Target person not found:', targetId);
            return [];
        }

        // The data structure follows a mathematical pattern:
        // Node with id n has children with ids n*2 (father) and n*2+1 (mother)
        // Therefore, for any node with id n, the parent id is Math.floor(n/2)
        
        const reversePath: string[] = [];
        let currentId: number = parseInt(targetId);
        
        // Build path from target back to root
        while (currentId >= 1) {
            reversePath.push(String(currentId));
            
            if (currentId === 1) {
                // Reached root, stop
                break;
            }
            
            // Calculate parent id
            currentId = Math.floor(currentId / 2);
        }

        // Reverse to get path from root to target
        return reversePath.reverse();
    }

    private expandToRevealPerson(targetId: string, callback: () => void) {
        if (targetId === '1') {
            // Root person is always visible
            callback();
            return;
        }

        const path = this.findPathToPerson(targetId);
        if (path.length === 0 || path[0] !== '1') {
            // Can't find path or path doesn't start with root
            console.log('No valid path found for person', targetId, 'path:', path);
            callback();
            return;
        }

        console.log('Path to person', targetId, ':', path);

        // The tree shows 4 generations by default (generations 0-3 are visible)
        // Path indices: 0=root, 1=parents, 2=grandparents, 3=great-grandparents (has expand button), 4+=only visible if expanded
        // Nodes get expand buttons when generations === 1, which happens at generation 3 (index 3)
        // So to see generation 4 (index 4), we need to expand the node at generation 3 (index 3)
        // To see generation 5 (index 5), we need to expand both index 3 and index 4, etc.
        
        const defaultGenerations = 4; // Shows generations 0-3 (indices 0-3)
        let needsExpansion = false;
        const nodesToExpand: string[] = [];

        // Check if target is beyond the default visible generations
        const targetIndex = path.length - 1;
        console.log('Target index:', targetIndex, 'Default generations:', defaultGenerations);
        
        if (targetIndex >= defaultGenerations) {
            // Target is beyond default visible range, we need to expand nodes
            // We need to expand all nodes from generation 3 (index 3) up to target's parent (index targetIndex - 1)
            for (let i = defaultGenerations - 1; i < targetIndex; i++) {
                const nodeId = path[i];
                console.log('Checking if node needs expansion:', nodeId, 'at index', i, 'already expanded?', this.expandedNodes.has(nodeId));
                if (!this.expandedNodes.has(nodeId)) {
                    nodesToExpand.push(nodeId);
                    needsExpansion = true;
                }
            }
        }

        console.log('Needs expansion:', needsExpansion, 'Nodes to expand:', nodesToExpand);

        if (!needsExpansion) {
            // No expansion needed, execute callback immediately
            callback();
            return;
        }

        // Expand all necessary nodes (need to expand in order from root to target)
        // Sort nodesToExpand by their position in the path to expand in correct order
        const sortedNodesToExpand = nodesToExpand.sort((a, b) => {
            const indexA = path.indexOf(a);
            const indexB = path.indexOf(b);
            return indexA - indexB;
        });

        console.log('Expanding nodes:', sortedNodesToExpand);
        
        // Collapse all currently expanded nodes first (same logic as manual expansion)
        // This prevents overlapping subtrees - collapse everything, then expand only what we need
        this.expandedNodes.clear();
        
        // Now expand only the nodes needed for this path
        sortedNodesToExpand.forEach(nodeId => {
            this.expandedNodes.add(nodeId);
        });

        // Update tree
        if (this.pedigreeTree) {
            this.pedigreeTree.update(this.selectedPersonId, this.expandedNodes);
        }

        // Wait for DOM to update, then execute callback
        // We need to wait for all expansions to complete
        requestAnimationFrame(() => {
            setTimeout(() => {
                callback();
            }, 200); // Give time for expansion animation/rendering
        });
    }

    private getDescendantsTowardsRoot(nodeId: string): string[] {
        // Get all descendants of nodeId that are closer to the root (id '1')
        // Traverse up from nodeId towards root: if even divide by 2, if odd subtract 1 then divide by 2
        const descendants: string[] = [];
        let currentId = parseInt(nodeId);
        
        while (currentId > 1) {
            if (currentId % 2 === 0) {
                // Even: divide by 2
                currentId = currentId / 2;
            } else {
                // Odd: subtract 1, then divide by 2
                currentId = (currentId - 1) / 2;
            }
            descendants.push(String(currentId));
        }
        
        return descendants;
    }

    private handleNodeExpand(nodeId: string) {
        // If this node is already expanded, collapse it
        if (this.expandedNodes.has(nodeId)) {
            this.expandedNodes.delete(nodeId);
        } else {
            // Get all descendants of nodeId that are closer to the root
            // These are the nodes that, if expanded, would show nodeId
            const descendants = this.getDescendantsTowardsRoot(nodeId);
            
            // Collapse nodes that are NOT descendants of the node being expanded
            // This preserves parent branches when expanding within them
            const nodesToRemove: string[] = [];
            this.expandedNodes.forEach(id => {
                if (id !== nodeId && !descendants.includes(id)) {
                    nodesToRemove.push(id);
                }
            });
            nodesToRemove.forEach(id => this.expandedNodes.delete(id));
            
            this.expandedNodes.add(nodeId);
        }

        // Update tree
        if (this.pedigreeTree) {
            this.pedigreeTree.update(this.selectedPersonId, this.expandedNodes);
        }
    }

    public destroy() {
        this.clearSecondaryViews();
        this.debugSidebar.destroy();
        this.hotkeyHelp.destroy();
    }
}

