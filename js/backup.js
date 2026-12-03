import { snapshot, mergeSnapshot } from "./database.js";
import { checkImages, safeURL, validateMemory } from "./memory.js";
import { validateCapsule } from "./capsules.js";
import { today } from "./ui.js";

function encodeImage(blob) {
    return new Promise((resolve, reject) => {
       const reader = new FileReader();
       reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(",") + 1));
       reader.onerror = () => reject(reader.error);
       reader.readAsDataURL(blob);
    });
}

export async function exportBackup() {
    const archive = await snapshot();
    const images = await Promise.all(archive.images.map(async row => ({
       memoryId: row.memoryId,
       files: await Promise.all(row.files.map(async ({name, blob}) =>
         ({ name, type: blob.type, data: await encodeImage(blob) }))),
    })));
    const document = { version: 1, memories: archive.memories, capsules: archive.capsules, images };
    const file = new Blob([JSON.stringify(document, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = "elsewhen-" + today() + ".json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function requireRecord(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid backup record.");
    return value;
}

function strings(values) {
    if (!Array.isArray(values) || values.some(value => typeof value !== "string")) {
       throw new Error("A backup list contains a non-text value.");
    }
    return values;
}

function string(value) {
    if (typeof value !== "string") throw new Error("A backup text field is missing or invalid.");
    return value;
}

function id(value) {
    if (typeof value !== "string" || !/^[a-z0-9-]{1,80}$/i.test(value)) throw new Error("Invalid backup ID.");
    return value;
}

function timestamp(value) {
    if (!Number.isFinite(value) || value < 0 || value > 253402300799999) {
       throw new Error("Invalid backup timestamp.");
    }
    return value;
}

function flag(value = false) {
    if (typeof value !== "boolean") throw new Error("A backup flag must be true or false.");
    return value;
}

function readMemory(input) {
    const row = requireRecord(input);
    const memory = {
       id: id(row.id), title: string(row.title), description: string(row.description),
       date: string(row.date), createdAt: timestamp(row.createdAt), category: string(row.category),
       tags: strings(row.tags), people: strings(row.people ?? []), location: string(row.location ?? ""),
       url: safeURL(string(row.url ?? "")), importance: row.importance ?? 3,
       favorite: flag(row.favorite), archived: flag(row.archived),
       lastViewedAt: timestamp(row.lastViewedAt ?? 0), lastSurfacedAt: timestamp(row.lastSurfacedAt ?? 0),
       dismissedAt: timestamp(row.dismissedAt ?? 0),
    };
    validateMemory(memory);
    return memory;
}

function readCapsule(input) {
    const row = requireRecord(input);
    const capsule = { id: id(row.id), title: string(row.title), message: string(row.message),
       createdAt: timestamp(row.createdAt), unlockAt: timestamp(row.unlockAt) };
    validateCapsule(capsule);
    return capsule;
}

function readImages(input) {
    const row = requireRecord(input);
    if (!Array.isArray(row.files) || row.files.length > 5) throw new Error("Invalid image group.");
    const files = row.files.map(file => {
       requireRecord(file);
       const name = string(file.name);
       const data = string(file.data);
       if (data.length > 5592410) throw new Error("An attachment exceeds 4 MB.");
       const bytes = Uint8Array.from(atob(data), value => value.charCodeAt(0));
       return { name, blob: new Blob([bytes], { type: string(file.type) }) };
    });
    checkImages(files);
    return { memoryId: id(row.memoryId), files };
}

function uniqueRows(values, convert, key, label) {
    const seen = new Set();
    return values.map(value => {
       const row = convert(value);
       if (seen.has(row[key])) throw new Error("Duplicate " + label + " ID inside the backup.");
       seen.add(row[key]);
       return row;
    });
}

export async function importBackup(file) {
    let data;
    try {
       data = JSON.parse(await file.text());
    } catch (error) {
       if (error instanceof SyntaxError) throw new Error("Choose a valid Elsewhen JSON backup.");
       throw error;
    }
    if (data?.version !== 1 || ![data.memories, data.capsules, data.images].every(Array.isArray)) {
       throw new Error("This file does not match Elsewhen backup version 1.");
    }
    const memories = uniqueRows(data.memories, readMemory, "id", "memory");
    const capsules = uniqueRows(data.capsules, readCapsule, "id", "capsule");
    const images = uniqueRows(data.images, readImages, "memoryId", "image group");
    const memoryIDs = new Set(memories.map(memory => memory.id));
    if (images.some(row => !memoryIDs.has(row.memoryId))) throw new Error("A backup image is missing its memory.");
    return mergeSnapshot({ memories, capsules, images });
}
