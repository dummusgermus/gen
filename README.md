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

Personen aus dem früheren TypeScript-Export neu erzeugen:

```bash
npm run export-people
```

## Entwicklung

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

## GitHub Pages / Domain

Deploy läuft per GitHub Actions auf GitHub Pages. Die Custom Domain ist `gen.erikmueller.io` (`public/CNAME`).

DNS (Beispiel):

- `CNAME` Record `gen` → `https://erikmueller.github.io/` (bzw. den Pages-Host deines Repos)

Im GitHub-Repo unter **Settings → Pages**: Source = GitHub Actions, Custom domain = `gen.erikmueller.io`.
