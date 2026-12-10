import type { Person } from '../types/pedigree';

export function isPersonAlive(person: Person): boolean {
    return person.isAlive === true;
}

export function getParentIds(personId: string): { fatherId: string; motherId: string } {
    const id = parseInt(personId, 10);
    return {
        fatherId: String(id * 2),
        motherId: String(id * 2 + 1),
    };
}

/**
 * Ahnentafel gender: even IDs are male, odd IDs are female.
 * Exception: id 1 (root) is male.
 */
export function getPersonGender(personId: string): 'male' | 'female' | null {
    const id = parseInt(personId, 10);
    if (!Number.isFinite(id) || id < 1) return null;
    if (id === 1) return 'male';
    return id % 2 === 0 ? 'male' : 'female';
}

export function getBirthYear(person: Person): number | undefined {
    if (person.birthYear != null) return person.birthYear;
    return yearFromIsoDate(person.birthDate);
}

export function getDeathYear(person: Person): number | undefined {
    if (person.deathYear != null) return person.deathYear;
    return yearFromIsoDate(person.deathDate);
}

export function getMarriageYear(person: Person): number | undefined {
    if (person.marriageYear != null) return person.marriageYear;
    return yearFromIsoDate(person.marriageDate);
}

function yearFromIsoDate(iso?: string): number | undefined {
    if (!iso) return undefined;
    const year = parseInt(iso.slice(0, 4), 10);
    return Number.isFinite(year) ? year : undefined;
}

export function parseIsoDate(
    iso?: string
): { year: number; month: number; day: number } | null {
    if (!iso) return null;
    const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    return {
        year: parseInt(match[1], 10),
        month: parseInt(match[2], 10),
        day: parseInt(match[3], 10),
    };
}

/**
 * Completed years between birth and an event.
 * Uses exact dates when both are available; otherwise falls back to years.
 */
export function ageAtEvent(
    birthDate: string | undefined,
    birthYear: number | undefined,
    eventDate: string | undefined,
    eventYear: number | undefined
): number | null {
    const birth = parseIsoDate(birthDate);
    const event = parseIsoDate(eventDate);

    if (birth && event) {
        let age = event.year - birth.year;
        if (
            event.month < birth.month ||
            (event.month === birth.month && event.day < birth.day)
        ) {
            age -= 1;
        }
        return age >= 0 ? age : null;
    }

    const resolvedBirthYear = birthYear ?? yearFromIsoDate(birthDate);
    const resolvedEventYear = eventYear ?? yearFromIsoDate(eventDate);
    if (resolvedBirthYear == null || resolvedEventYear == null) return null;

    const age = resolvedEventYear - resolvedBirthYear;
    return age >= 0 ? age : null;
}

export function ageAtDeath(person: Person): number | null {
    return ageAtEvent(
        person.birthDate,
        person.birthYear,
        person.deathDate,
        person.deathYear
    );
}

export function ageAtMarriage(person: Person): number | null {
    return ageAtEvent(
        person.birthDate,
        person.birthYear,
        person.marriageDate,
        person.marriageYear
    );
}

/** Ahnentafel: known child of person n is floor(n / 2). */
export function getKnownChildId(personId: string): string | null {
    const id = parseInt(personId, 10);
    if (!Number.isFinite(id) || id < 2) return null;
    return String(Math.floor(id / 2));
}

export function getKnownChild(person: Person, people: Person[]): Person | null {
    const childId = getKnownChildId(person.id);
    if (!childId) return null;
    return people.find((entry) => entry.id === childId) || null;
}

/** Parent's age when the known tree child was born. */
export function ageAtKnownChildBirth(person: Person, people: Person[]): number | null {
    const child = getKnownChild(person, people);
    if (!child) return null;
    return ageAtEvent(
        person.birthDate,
        person.birthYear,
        child.birthDate,
        child.birthYear
    );
}

export function getPortraitFilenames(person: Person): {
    primary: string | null;
    alt: string | null;
} {
    if (person.imageUrl) {
        return { primary: person.imageUrl, alt: null };
    }

    return {
        primary: 'portrait.png',
        alt: 'portrait_alt.png',
    };
}

function isUsableNamePart(part: string | undefined): part is string {
    if (!part) return false;
    const cleaned = part.trim();
    if (!cleaned || cleaned === '?' || cleaned === '.') return false;
    // Ignore initials like "C."
    if (/^[A-Za-zÄÖÜäöüß]\.$/.test(cleaned)) return false;
    return true;
}

export interface ParsedPersonName {
    first?: string;
    middles: string[];
    last?: string;
}

/**
 * Splits a full name: first token = Rufname, last = Nachname,
 * everything between = individual Zweitnamen.
 * Example: "Monika Ilse Frieda Kammann"
 * → first Monika, middles [Ilse, Frieda], last Kammann
 */
export function parsePersonName(fullName: string): ParsedPersonName {
    const parts = fullName
        .trim()
        .split(/\s+/)
        .map((part) => part.trim())
        .filter(Boolean);

    if (parts.length === 0) return { middles: [] };

    if (parts.length === 1) {
        return {
            first: isUsableNamePart(parts[0]) ? parts[0] : undefined,
            middles: [],
        };
    }

    const first = isUsableNamePart(parts[0]) ? parts[0] : undefined;
    const last = isUsableNamePart(parts[parts.length - 1])
        ? parts[parts.length - 1]
        : undefined;
    const middles = parts.slice(1, -1).filter(isUsableNamePart);

    return { first, middles, last };
}

/** Compact label without middle names, e.g. "Monika Kammann". */
export function formatShortName(person: Person): string {
    const { first, last } = parsePersonName(person.name);
    if (first && last) return `${first} ${last}`;
    return first || last || person.name;
}

export function formatFullName(person: Person): string {
    return person.name.trim();
}

/** Formats YYYY-MM-DD as a German date with leading zeros, e.g. 08.12.2001 */
export function formatFullDate(iso?: string): string | undefined {
    if (!iso) return undefined;
    const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return iso;

    const year = match[1];
    const month = match[2];
    const day = match[3];
    if (!year || !month || !day) return iso;

    return `${day}.${month}.${year}`;
}

export function hasMapCoordinates(location?: { lat: number; lng: number } | null): boolean {
    return !!location && location.lat !== 0 && location.lng !== 0;
}

/** Path from root (id 1) to the given person using Ahnentafel IDs. */
export function getPathToRoot(personId: string, people: Person[]): Person[] {
    const personMap = new Map(people.map((person) => [person.id, person]));
    const reversePath: Person[] = [];
    let currentId = parseInt(personId, 10);

    if (!Number.isFinite(currentId) || currentId < 1) {
        return [];
    }

    while (currentId >= 1) {
        const person = personMap.get(String(currentId));
        if (person) {
            reversePath.push(person);
        }

        if (currentId === 1) break;
        currentId = Math.floor(currentId / 2);
    }

    return reversePath.reverse();
}
