export type Theme = 'light' | 'dark';

class ThemeManager {
    private currentTheme: Theme;
    private listeners: Set<(theme: Theme) => void> = new Set();

    constructor() {
        // Check for saved theme, otherwise default to 'dark'
        const savedTheme = localStorage.getItem('theme') as Theme | null;
        
        if (savedTheme) {
            this.currentTheme = savedTheme;
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            this.currentTheme = 'dark';
        } else {
            // Default to dark mode
            this.currentTheme = 'dark';
        }
        
        this.applyTheme(this.currentTheme);
    }

    private applyTheme(theme: Theme) {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }

    public getTheme(): Theme {
        return this.currentTheme;
    }

    public toggleTheme() {
        const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.setTheme(newTheme);
    }

    public setTheme(theme: Theme) {
        this.currentTheme = theme;
        localStorage.setItem('theme', theme);
        this.applyTheme(theme);
        
        // Notify all listeners
        this.listeners.forEach(listener => listener(theme));
    }

    public subscribe(listener: (theme: Theme) => void) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }
}

// Export a singleton instance
export const themeManager = new ThemeManager();

