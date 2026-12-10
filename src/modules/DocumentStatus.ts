import type { Person } from '../types/pedigree';
import { dataSource } from '../data/DataSource';
import { getStandesamtForPlace } from '../data/standesaemter';
import { getParentIds, isPersonAlive } from '../utils/personHelpers';

export type MissingDocument = 'geburtsurkunde' | 'sterbeurkunde';

export interface MissingDocumentDetail {
    type: MissingDocument;
    place?: string;
    standesamt?: string;
}

export interface DocumentTodo {
    person: Person;
    missing: MissingDocumentDetail[];
}

interface CertificateStatus {
    hasBirth: boolean;
    hasDeath: boolean;
}

async function certificateExists(personId: string, filename: string): Promise<boolean> {
    return dataSource.hasPersonFile(personId, filename);
}

async function getCertificateStatus(person: Person): Promise<CertificateStatus> {
    const [hasBirth, hasDeath] = await Promise.all([
        certificateExists(person.id, 'geburtsurkunde.pdf'),
        isPersonAlive(person)
            ? Promise.resolve(true)
            : certificateExists(person.id, 'sterbeurkunde.pdf'),
    ]);

    return { hasBirth, hasDeath };
}

function getDocumentPlace(person: Person, type: MissingDocument): string | undefined {
    const location = type === 'geburtsurkunde' ? person.birthLocation : person.deathLocation;
    const place = location?.place?.trim();
    return place || undefined;
}

function getMissingDocuments(person: Person, status: CertificateStatus): MissingDocumentDetail[] {
    const missing: MissingDocumentDetail[] = [];

    if (!status.hasBirth) {
        const place = getDocumentPlace(person, 'geburtsurkunde');
        missing.push({
            type: 'geburtsurkunde',
            place,
            standesamt: getStandesamtForPlace(place),
        });
    }

    if (!isPersonAlive(person) && !status.hasDeath) {
        const place = getDocumentPlace(person, 'sterbeurkunde');
        missing.push({
            type: 'sterbeurkunde',
            place,
            standesamt: getStandesamtForPlace(place),
        });
    }

    return missing;
}

/**
 * Walks the pedigree from the root toward ancestors and returns only the
 * current document frontier: people whose child (or the root) is complete,
 * but who still miss a birth/death certificate themselves.
 */
export async function getDocumentTodos(
    people: Person[],
    rootPersonId: string = '1'
): Promise<DocumentTodo[]> {
    const personMap = new Map(people.map((person) => [person.id, person]));
    const todos: DocumentTodo[] = [];
    const queue: string[] = [rootPersonId];
    const visited = new Set<string>();

    while (queue.length > 0) {
        const id = queue.shift()!;
        if (visited.has(id)) continue;
        visited.add(id);

        const person = personMap.get(id);
        if (!person) continue;

        const status = await getCertificateStatus(person);
        const missing = getMissingDocuments(person, status);

        if (missing.length > 0) {
            todos.push({ person, missing });
            continue;
        }

        const { fatherId, motherId } = getParentIds(id);
        if (personMap.has(fatherId)) queue.push(fatherId);
        if (personMap.has(motherId)) queue.push(motherId);
    }

    return todos;
}

export function clearCertificateCache(): void {
    // Existence checks are cached inside DataSource and cleared on reconnect.
}

export function documentLabel(doc: MissingDocument): string {
    return doc === 'geburtsurkunde' ? 'Geburtsurkunde' : 'Sterbeurkunde';
}
