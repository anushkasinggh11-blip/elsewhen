export const categories = ["Life", "Learning", "Work", "Ideas", "Discoveries", "Projects"];
export const categoryOptions = categories.map(category => [category, category]);

export function csv(text) {
    const seen = new Set();
    return text.split(",")
       .map(value => value.trim())
       .filter(value => {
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

export function makeMemory(form) {
    const title = form.get("title").trim();
    const description = form.get("description").trim();
    const date = form.get("date");
    const category = form.get("category");
    const tags = csv(form.get("tags"));

    if (!title || title.length > 120 || !description || description.length > 12000) {
       throw new Error("Enter a title and a description.");
    }
    if (!validDate(date) || !categories.includes(category)) {
       throw new Error("Choose a valid date and category.");
    }
    if (tags.length > 15 || tags.some(tag => tag.length > 40)) {
       throw new Error("Use up to 15 tags, each at most 40 characters.");
    }

    return {
       id: crypto.randomUUID(),
       title, description, date, category, tags,
       createdAt: Date.now()
    };
}
