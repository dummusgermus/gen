export interface Person {
    id: string;
    name: string;
    birthYear?: number;
    deathYear?: number;
    marriageYear?: number;
    /** Exact birth date as YYYY-MM-DD; shown only on the person detail page */
    birthDate?: string;
    /** Exact death date as YYYY-MM-DD; shown only on the person detail page */
    deathDate?: string;
    /** Exact marriage date as YYYY-MM-DD; shown only on the person detail page */
    marriageDate?: string;
    /** Partner/spouse person id for the recorded marriage */
    spouseId?: string;
    isAlive?: boolean; // Optional: true if person is alive, undefined/false means dead (default)
    parentIds?: {
        fatherId?: string;
        motherId?: string;
    };
    imageUrl?: string;
    birthLocation?: {
        lat: number;
        lng: number;
        place: string;
    };
    deathLocation?: {
        lat: number;
        lng: number;
        place: string;
    };
    marriageLocation?: {
        lat: number;
        lng: number;
        place: string;
    };
}

