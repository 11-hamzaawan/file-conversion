# Forma

A responsive, browser-based file conversion and PDF tools workspace.

## Run locally

Serve this folder over HTTP (recommended for browser APIs):

```sh
python3 -m http.server 8765
```

Then open `http://localhost:8765`.

## Tools

- JPG ↔ PNG image conversion
- DOCX → PDF and XLS/XLSX → PDF
- PDF → Excel and PDF ↔ PowerPoint
- PDF text/highlight/rotation edits, merge, and re-save

Files are processed in the browser and are not uploaded. Conversion libraries are included in `vendor/` and served locally; no CDN or internet access is needed at runtime.

Some conversions intentionally prioritize readable content over visual fidelity: Word formatting/images, spreadsheet styling/charts, and PowerPoint/PDF layouts and images are not preserved. PDF-to-Excel extracts selectable text; scanned PDFs require OCR first. PDF edit actions apply to the first page (except rotation, which applies to all pages).
