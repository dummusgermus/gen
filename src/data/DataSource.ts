import type { Person } from '../types/pedigree';
import type { StandesamtMapping } from './standesaemter';
import { setStandesamtMappings } from './standesaemter';

const DB_NAME = 'genealogy-data-source';
const DB_VERSION = 1;
const HANDLE_STORE = 'handles';
const HANDLE_KEY = 'data-directory';
const NAME_KEY = 'genealogy-data-directory-name';

export type DataSourceStatus =
    | { state: 'disconnected' }
    | { state: 'ready'; directoryName: string; peopleCount: number }
    | { state: 'error'; message: string };

type DataSourceListener = (status: DataSourceStatus) => void;

function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(HANDLE_STORE)) {
                db.createObjectStore(HANDLE_STORE);
            }
        };
        request.onsuccess = () => resolve(request.result);
    });
}

async function idbGetHandle(): Promise<FileSystemDirectoryHandle | null> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(HANDLE_STORE, 'readonly');
        const store = tx.objectStore(HANDLE_STORE);
        const request = store.get(HANDLE_KEY);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed'));
        request.onsuccess = () => {
            resolve((request.result as FileSystemDirectoryHandle | undefined) ?? null);
        };
    });
}

async function idbSetHandle(handle: FileSystemDirectoryHandle | null): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(HANDLE_STORE, 'readwrite');
        const store = tx.objectStore(HANDLE_STORE);
        const request = handle ? store.put(handle, HANDLE_KEY) : store.delete(HANDLE_KEY);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB write failed'));
        request.onsuccess = () => resolve();
    });
}

async function ensurePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
    const descriptor: FileSystemHandlePermissionDescriptor = { mode: 'read' };
    if ((await handle.queryPermission(descriptor)) === 'granted') return true;
    if ((await handle.requestPermission(descriptor)) === 'granted') return true;
    return false;
}

function normalizePeople(data: unknown): Person[] {
    const list = Array.isArray(data)
        ? data
        : data && typeof data === 'object' && Array.isArray((data as { people?: unknown }).people)
          ? (data as { people: unknown[] }).people
          : null;

    if (!list) {
        throw new Error('people.json muss ein Array von Personen sein (oder { "people": [...] }).');
    }

    const people = list.filter((entry): entry is Person => {
        return !!entry && typeof entry === 'object' && typeof (entry as Person).id === 'string';
    });

    return people.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));
}

export function isDirectoryPickerSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

class DataSource {
    private peopleDirectory: FileSystemDirectoryHandle | null = null;
    private people: Person[] = [];
    private directoryName: string | null = localStorage.getItem(NAME_KEY);
    private urlCache = new Map<string, string>();
    private existsCache = new Map<string, boolean>();
    private listeners = new Set<DataSourceListener>();
    private status: DataSourceStatus = { state: 'disconnected' };

    public getStatus(): DataSourceStatus {
        return this.status;
    }

    public isConnected(): boolean {
        return this.status.state === 'ready';
    }

    public getPeople(): Person[] {
        return this.people;
    }

    public getDirectoryName(): string | null {
        return this.directoryName;
    }

    public subscribe(listener: DataSourceListener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    private setStatus(status: DataSourceStatus) {
        this.status = status;
        this.listeners.forEach((listener) => listener(status));
    }

    private revokeUrls() {
        for (const url of this.urlCache.values()) {
            URL.revokeObjectURL(url);
        }
        this.urlCache.clear();
        this.existsCache.clear();
    }

    /**
     * Try to restore a previously granted directory handle from IndexedDB.
     * Returns true when people data was loaded successfully.
     */
    public async initialize(): Promise<boolean> {
        if (!isDirectoryPickerSupported()) {
            this.setStatus({
                state: 'error',
                message:
                    'Dieser Browser unterstützt keinen lokalen Ordnerzugriff. Bitte Chrome oder Edge verwenden.',
            });
            return false;
        }

        try {
            const handle = await idbGetHandle();
            if (!handle) {
                this.setStatus({ state: 'disconnected' });
                return false;
            }

            const permitted = await ensurePermission(handle);
            if (!permitted) {
                this.setStatus({ state: 'disconnected' });
                return false;
            }

            await this.loadFromHandle(handle);
            return true;
        } catch (error) {
            console.warn('Could not restore data directory', error);
            this.setStatus({ state: 'disconnected' });
            return false;
        }
    }

    public async pickDirectory(): Promise<boolean> {
        if (!isDirectoryPickerSupported()) {
            this.setStatus({
                state: 'error',
                message:
                    'Dieser Browser unterstützt keinen lokalen Ordnerzugriff. Bitte Chrome oder Edge verwenden.',
            });
            return false;
        }

        const handle = await window.showDirectoryPicker({
            id: 'genealogy-data',
            mode: 'read',
            startIn: 'documents',
        });

        await this.loadFromHandle(handle);
        return true;
    }

    public async reconnect(): Promise<boolean> {
        return this.pickDirectory();
    }

    public async disconnect(): Promise<void> {
        this.revokeUrls();
        this.peopleDirectory = null;
        this.people = [];
        this.directoryName = null;
        localStorage.removeItem(NAME_KEY);
        await idbSetHandle(null);
        setStandesamtMappings([]);
        this.setStatus({ state: 'disconnected' });
    }

    private async loadFromHandle(handle: FileSystemDirectoryHandle): Promise<void> {
        const peopleFile = await handle.getFileHandle('people.json');
        const file = await peopleFile.getFile();
        const parsed = JSON.parse(await file.text()) as unknown;
        const people = normalizePeople(parsed);

        let peopleDirectory: FileSystemDirectoryHandle | null = null;
        try {
            peopleDirectory = await handle.getDirectoryHandle('people');
        } catch {
            peopleDirectory = null;
        }

        let standesamtMappings: StandesamtMapping[] = [];
        try {
            const standesamtFile = await handle.getFileHandle('standesaemter.json');
            const standesamtText = await (await standesamtFile.getFile()).text();
            const standesamtParsed = JSON.parse(standesamtText) as unknown;
            if (Array.isArray(standesamtParsed)) {
                standesamtMappings = standesamtParsed as StandesamtMapping[];
            }
        } catch {
            standesamtMappings = [];
        }

        this.revokeUrls();
        this.peopleDirectory = peopleDirectory;
        this.people = people;
        this.directoryName = handle.name;
        localStorage.setItem(NAME_KEY, handle.name);
        setStandesamtMappings(standesamtMappings);
        await idbSetHandle(handle);

        this.setStatus({
            state: 'ready',
            directoryName: handle.name,
            peopleCount: people.length,
        });
    }

    private cacheKey(personId: string, filename: string): string {
        return `${personId}/${filename}`;
    }

    private async getPersonFileHandle(
        personId: string,
        filename: string
    ): Promise<FileSystemFileHandle | null> {
        if (!this.peopleDirectory) return null;

        try {
            const personDir = await this.peopleDirectory.getDirectoryHandle(personId);
            return await personDir.getFileHandle(filename);
        } catch {
            return null;
        }
    }

    public async hasPersonFile(personId: string, filename: string): Promise<boolean> {
        const key = this.cacheKey(personId, filename);
        const cached = this.existsCache.get(key);
        if (cached !== undefined) return cached;

        const handle = await this.getPersonFileHandle(personId, filename);
        const exists = !!handle;
        this.existsCache.set(key, exists);
        return exists;
    }

    public async resolvePersonFile(personId: string, filename: string): Promise<string | null> {
        const key = this.cacheKey(personId, filename);
        const cached = this.urlCache.get(key);
        if (cached) return cached;

        const handle = await this.getPersonFileHandle(personId, filename);
        if (!handle) {
            this.existsCache.set(key, false);
            return null;
        }

        const file = await handle.getFile();
        const url = URL.createObjectURL(file);
        this.urlCache.set(key, url);
        this.existsCache.set(key, true);
        return url;
    }

    public getCachedPersonFileUrl(personId: string, filename: string): string | null {
        return this.urlCache.get(this.cacheKey(personId, filename)) ?? null;
    }
}

export const dataSource = new DataSource();
