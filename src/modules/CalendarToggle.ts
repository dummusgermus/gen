export class CalendarToggle {
    private button: HTMLButtonElement;
    private onToggle: () => void;
    private isCalendarView = false;

    constructor(onToggle: () => void) {
        this.onToggle = onToggle;
        this.button = document.createElement('button');
        this.button.className = 'calendar-toggle';
        this.button.setAttribute('aria-label', 'Geburtstagskalender');
        this.button.title = 'Kalender';
        this.button.addEventListener('click', () => {
            this.isCalendarView = !this.isCalendarView;
            this.updateIcon();
            this.onToggle();
        });
        this.updateIcon();
    }

    private updateIcon() {
        // Cake icon; tree icon when calendar is open (return to Stammbaum)
        if (this.isCalendarView) {
            this.button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 15.75l-2.489-2.489m0 0a3.375 3.375 0 10-4.773-4.773 3.375 3.375 0 004.774 4.774zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            `;
            this.button.setAttribute('aria-label', 'Zurück zum Stammbaum');
            this.button.title = 'Stammbaum';
        } else {
            this.button.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 8.25v-1.5m0 1.5c-1.355 0-2.697.056-4.024.166C6.845 8.51 6 9.473 6 10.608v2.513m6-4.871c1.355 0 2.697.056 4.024.166C17.155 8.51 18 9.473 18 10.608v2.513M15 8.25v-1.5m-6 1.5v-1.5m12 9.75-1.5.75a3.354 3.354 0 0 1-3 0 3.354 3.354 0 0 0-3 0 3.354 3.354 0 0 1-3 0 3.354 3.354 0 0 0-3 0 3.354 3.354 0 0 1-3 0L3 16.5m15-3.379a48.474 48.474 0 0 0-6-.371c-2.032 0-4.034.126-6 .371m12 0c.39.049.777.102 1.163.16 1.07.16 1.837 1.094 1.837 2.175v5.169c0 .621-.504 1.125-1.125 1.125H4.125A1.125 1.125 0 0 1 3 20.625v-5.17c0-1.08.768-2.014 1.837-2.174A47.78 47.78 0 0 1 6 13.12" />
                </svg>
            `;
            this.button.setAttribute('aria-label', 'Geburtstagskalender');
            this.button.title = 'Kalender';
        }
        this.button.classList.toggle('active', this.isCalendarView);
    }

    public setCalendarView(isCalendarView: boolean) {
        this.isCalendarView = isCalendarView;
        this.updateIcon();
    }

    public getElement(): HTMLButtonElement {
        return this.button;
    }
}
