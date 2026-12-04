# Elsewhen

Elsewhen is a browser-local memory archive.
Capture a memory, search its details, browse event dates, and follow meaningful connections between entries.

## Run locally

Open the project folder in VS Code. In **Terminal → New Terminal**, run:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://127.0.0.1:8000/>.
Keep the terminal open while using the app.
Use the same browser, address and port each time to return to the same archive.

## Try the features

- Save a memory with an event date, tags and an image. Refresh to see the saved record.
- Search text under **All Memories**, or use the **Timeline** to navigate by date.
- Give two entries the same tag or person to see a real connection in **Constellations**.
- Open **Then vs Now** from **All Memories** to compare two saved entries.
- Use **Settings** to load optional sample entries or export a JSON backup.

Memories, attachments and capsules live in IndexedDB.
Small interface preferences live in LocalStorage.
Capsules hide their messages in the interface until the date arrives.
JSON backups include capsule messages and images.
