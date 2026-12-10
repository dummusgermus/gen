export class PedigreeEdges {
    private svg: SVGElement;

    constructor(startX: number, startY: number, endX: number, endY: number) {
        this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        this.svg.setAttribute('class', 'pedigree-edges');
        
        const width = Math.abs(endX - startX);
        const height = Math.abs(endY - startY);
        const top = Math.min(startY, endY);
        const left = Math.min(startX, endX);

        this.svg.style.position = 'absolute';
        this.svg.style.top = `${top}px`;
        this.svg.style.left = `${left}px`;
        this.svg.style.width = `${width}px`;
        this.svg.style.height = `${height}px`;
        this.svg.style.pointerEvents = 'none';
        this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        // Stroke color is set via CSS for theme-aware subtle styling
        this.svg.setAttribute('stroke-width', '1.5');
        this.svg.setAttribute('fill', 'none');

        // Horizontal line from child
        const line1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line1.setAttribute('x1', '0');
        line1.setAttribute('y1', String(startY - top));
        line1.setAttribute('x2', String(width / 2));
        line1.setAttribute('y2', String(startY - top));
        this.svg.appendChild(line1);

        // Vertical line
        const line2 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line2.setAttribute('x1', String(width / 2));
        line2.setAttribute('y1', String(startY - top));
        line2.setAttribute('x2', String(width / 2));
        line2.setAttribute('y2', String(endY - top));
        this.svg.appendChild(line2);

        // Horizontal line to parent
        const line3 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line3.setAttribute('x1', String(width / 2));
        line3.setAttribute('y1', String(endY - top));
        line3.setAttribute('x2', String(width));
        line3.setAttribute('y2', String(endY - top));
        this.svg.appendChild(line3);
    }

    public getElement(): SVGElement {
        return this.svg;
    }
}

