# Lokales Datenpaket

Kopiere diesen Ordner (oder lege einen eigenen an) und fülle ihn mit echten Daten:

```text
mein-stammbaum/
  people.json
  standesaemter.json   (optional)
  people/
    1/
      portrait.png
      portrait_alt.png   (optional)
      geburtsurkunde.pdf
      heiratsurkunde.pdf
      sterbeurkunde.pdf
    2/
      ...
```

1. Benenne `people.example.json` in `people.json` um und ersetze die Beispieldaten.
2. Lege Medien unter `people/<id>/` ab.
3. Öffne die Website und wähle diesen Ordner im Dateidialog.
4. Chrome/Edge merken sich den Ordner für spätere Besuche (IndexedDB + File System Access API).

Wichtig: `people/` muss ein **echter Unterordner** im gewählten Datenpaket sein.
Windows-Junctions/Symlinks auf Ordner außerhalb werden vom Browser meist blockiert —
dann laden Personen, aber keine Bilder/Urkunden.

Zum erneuten Ändern: Debug-Modus mit `X`, Abschnitt „Datenquelle“.
