export type PlaceFilter = 'birth' | 'death' | 'migration' | 'stammbaum' | 'standesamt';

export class MapFilter {
    private select: HTMLSelectElement;
    private onChange: (value: PlaceFilter) => void;

    constructor(value: PlaceFilter, onChange: (value: PlaceFilter) => void) {
        this.onChange = onChange;
        this.select = document.createElement('select');
        this.select.className = 'map-filter';
        this.select.value = value;

        const options: Array<{ value: PlaceFilter; label: string }> = [
            { value: 'birth', label: 'Geburtsorte' },
            { value: 'death', label: 'Sterbeorte' },
            { value: 'standesamt', label: 'Standesämter' },
            { value: 'migration', label: 'Migration' },
            { value: 'stammbaum', label: 'Stammbaum' },
        ];

        for (const option of options) {
            const element = document.createElement('option');
            element.value = option.value;
            element.textContent = option.label;
            this.select.appendChild(element);
        }

        this.select.addEventListener('change', () => {
            this.onChange(this.select.value as PlaceFilter);
        });
    }

    public setValue(value: PlaceFilter) {
        this.select.value = value;
    }

    public getElement(): HTMLSelectElement {
        return this.select;
    }
}

