
export interface DraggableContainerRef {
    centerOnElement: (element: HTMLElement) => void;
}

export class DraggableContainer {
    private container: HTMLDivElement;
    private content: HTMLDivElement;
    private isDragging = false;
    private scale = 1;
    private position = { x: 100, y: 200 };
    private dragStart = { x: 0, y: 0, posX: 0, posY: 0 };
    private ref: DraggableContainerRef;
    private onScaleChangeCallbacks: (() => void)[] = [];

    constructor(container: HTMLElement) {
        this.container = container as HTMLDivElement;
        this.content = document.createElement('div');
        this.content.className = 'draggable-content';
        this.container.appendChild(this.content);

        this.ref = {
            centerOnElement: (element: HTMLElement) => {
                const containerRect = this.container.getBoundingClientRect();
                const elementRect = element.getBoundingClientRect();

                this.position = {
                    x: -(elementRect.left - containerRect.width / 2 + elementRect.width / 2 - containerRect.left),
                    y: -(elementRect.top - containerRect.height / 2 + elementRect.height / 2 - containerRect.top)
                };
                this.updateTransform();
            }
        };

        this.setupEventListeners();
        this.updateTransform();
    }

    private setupEventListeners() {
        this.container.addEventListener('wheel', this.handleWheel.bind(this), { passive: false });
        this.container.addEventListener('mousedown', this.handleMouseDown.bind(this));
        window.addEventListener('mousemove', this.handleMouseMove.bind(this));
        window.addEventListener('mouseup', this.handleMouseUp.bind(this));
    }

    private handleWheel(e: WheelEvent) {
        e.preventDefault();
        const delta = e.deltaY * -0.001;
        const oldScale = this.scale;
        this.scale = Math.min(Math.max(0.1, this.scale + delta), 3);
        this.updateTransform();
        // Notify listeners when scale actually changes
        if (oldScale !== this.scale) {
            this.notifyScaleChange();
        }
    }

    private handleMouseDown(e: MouseEvent) {
        if (e.button !== 0) return;
        this.isDragging = true;
        this.container.classList.add('dragging');
        this.dragStart = {
            x: e.clientX,
            y: e.clientY,
            posX: this.position.x,
            posY: this.position.y
        };
    }

    private handleMouseMove(e: MouseEvent) {
        if (!this.isDragging) return;

        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;

        this.position = {
            x: this.dragStart.posX + dx,
            y: this.dragStart.posY + dy
        };
        this.updateTransform();
    }

    private handleMouseUp() {
        this.isDragging = false;
        this.container.classList.remove('dragging');
    }

    private updateTransform() {
        this.content.style.transform = `translate(${this.position.x}px, ${this.position.y}px) scale(${this.scale})`;
        if (!this.isDragging) {
            this.content.style.transition = 'transform 0.1s';
        } else {
            this.content.style.transition = 'none';
        }
    }
    
    private notifyScaleChange() {
        // Notify immediately (callbacks can handle debouncing if needed)
        this.onScaleChangeCallbacks.forEach(callback => callback());
    }
    
    public onScaleChange(callback: () => void) {
        this.onScaleChangeCallbacks.push(callback);
    }
    
    public removeScaleChangeListener(callback: () => void) {
        const index = this.onScaleChangeCallbacks.indexOf(callback);
        if (index > -1) {
            this.onScaleChangeCallbacks.splice(index, 1);
        }
    }

    public getContentElement(): HTMLDivElement {
        return this.content;
    }

    public getRef(): DraggableContainerRef {
        return this.ref;
    }

    public getScale(): number {
        return this.scale;
    }

    public destroy() {
        this.container.removeEventListener('wheel', this.handleWheel.bind(this));
        this.container.removeEventListener('mousedown', this.handleMouseDown.bind(this));
        window.removeEventListener('mousemove', this.handleMouseMove.bind(this));
        window.removeEventListener('mouseup', this.handleMouseUp.bind(this));
    }
}

