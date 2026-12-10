# Stammbaum

Web-App zur Ansicht eines privaten Stammbaums. Personen, Porträts und Urkunden bleiben lokal und werden nicht ins Repository geschrieben.

## Lokale Daten

Die Website lädt Familiendaten über die **File System Access API** (Chrome/Edge):

1. Lege ein Datenpaket an (siehe `data-template/`).
2. Öffne die Website und wähle den Ordner.
3. Die Verbindung wird für spätere Sitzungen gespeichert.
4. Im Debug-Modus (`X`) kannst du den Ordner ändern oder trennen.

Erwartete Struktur:

```text
datenordner/
  people.json
  standesaemter.json   (optional)
  people/
    <id>/portrait.png
    <id>/geburtsurkunde.pdf
    ...
```

Für dieses Projekt liegt das persönliche Paket lokal unter `family-data/` (gitignored).
`people/` muss dort als echter Ordner liegen (keine Junction/Symlink nach außerhalb),
sonst blockiert der Browser Porträts und Urkunden.

Personen aus dem früheren TypeScript-Export neu erzeugen:

```bash
npm run export-people
```

## Entwicklung

```bash
npm install
npm run dev
```

Build / Preview:

```bash
npm run build
npm run preview
```

Deploy to GitHub Pages:

```bash
npm run deploy
```

Das baut das Projekt und veröffentlicht `dist/` auf dem Branch `gh-pages`.

## GitHub Pages / Domain

Custom Domain: `gen.erikmueller.io` (`public/CNAME`).

1. Repo auf GitHub anlegen und `main` pushen.
2. Einmalig deployen: `npm run deploy`
3. Im Repo unter **Settings → Pages**:
   - Source: **Deploy from a branch**
   - Branch: `gh-pages` / `/ (root)`
   - Custom domain: `gen.erikmueller.io`

DNS (Beispiel):

- `CNAME` Record `gen` → `<user>.github.io`
