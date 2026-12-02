export const categories = ["Life", "Learning", "Work", "Ideas", "Discoveries", "Projects"];
export const categoryOptions = categories.map(category => [category, category]);

export function csv(text) {
    const seen = new Set();
    return text.split(",").map(value => value.trim()).filter(value => {
       const key = value.toLocaleLowerCase();
       if (!value || seen.has(key)) return false;
       seen.add(key);
       return true;
    });
}

export function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function byEventDate(memories) {
    return [...memories].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function safeURL(text) {
    if (!text) return "";
    try {
       const url = new URL(text);
       if (url.protocol === "https:" || url.protocol === "http:") return url.href;
    } catch {
       // Invalid input is reported in the form below.
    }
    throw new Error("Enter a link starting with https:// or http://.");
}

export function validateMemory(memory) {
    const { title, description, date, category, tags, people, location, importance, url } = memory;
    if (!title.trim() || title.length > 120 || !description.trim() || description.length > 12000) {
       throw new Error("Enter a title and a description.");
    }
    if (!validDate(date) || !categories.includes(category)) {
       throw new Error("Choose a valid date and category.");
    }
    if (tags.length > 15 || tags.some(tag => !tag || tag.length > 40)) {
       throw new Error("Use up to 15 tags, each at most 40 characters.");
    }
    if (people.length > 15 || people.some(person => !person || person.length > 60) || location.length > 120) {
       throw new Error("Keep people and locations within the displayed limits.");
    }
    if (!Number.isInteger(importance) || importance < 1 || importance > 5) {
       throw new Error("Choose an importance from 1 to 5.");
    }
    safeURL(url);
}

export function makeMemory(form, old) {
    const memory = {
       ...old,
       id: old?.id || crypto.randomUUID(),
       createdAt: old?.createdAt ?? Date.now(),
       title: form.get("title").trim(),
       description: form.get("description").trim(),
       date: form.get("date"),
       category: form.get("category"),
       tags: csv(form.get("tags")),
       people: csv(form.get("people")),
       location: form.get("location").trim(),
       url: safeURL(form.get("url").trim()),
       importance: Number(form.get("importance")),
       favorite: old?.favorite || false,
       archived: old?.archived || false,
    };
    validateMemory(memory);
    return memory;
}

const allowedImages = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"]);

export function checkImages(files) {
    if (files.length > 5 || files.some(({blob}) => !allowedImages.has(blob.type) || blob.size > 4 * 1024 * 1024)) {
       throw new Error("Use up to five PNG, JPEG, GIF, WebP or AVIF files, up to 4 MB each.");
    }
}
