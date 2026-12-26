---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The exported CSV can separate its fields with `;`, which opens in columns in an Excel whose decimal mark is the comma: `list.exportDelimiter: ';'` in one list, `<ListDefaultsProvider exportDelimiter=';'>` for every export menu, `delimiter` in `ExportMenu` and `exportToCSV`. The default is still `,`. Numbers are written with a point as before: give a column a `meta.exportFormat` for another text. New type `CsvDelimiter`.
