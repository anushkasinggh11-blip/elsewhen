import {
    filtersFor,
    highlights,
    queryTerms,
    search
} from "./search.js";
import { categoryOptions, makeMemory, checkImages } from "./memory.js";
import {
    el,
    field,
    input,
    select,
    link,
    empty,
    dateLabel,
    today,
    action
} from "./ui.js";

const importanceOptions = [[1, "1 · Low"], [2, "2"], [3, "3 · Normal"], [4, "4"], [5, "5 · Milestone"]];
const imageHint = "Up to 5 images, 4 MB each. PNG, JPEG, GIF, WebP or AVIF.";

export function memoryLink(memory) {
    return link(memory.title, "#memory/" + encodeURIComponent(memory.id));
}

function missing() {
    return el("section", {}, el("h1", {}, "Memory unavailable"),
       link("Back to All Memories", "#memories"));
}

export function captureView(ctx, id) {
    const old = id && ctx.memories.find(memory => memory.id === id);
    if (id && !old) return missing();
    const removed = new Set();
    const existing = el("div");
    const images = input("images", { type: "file", accept: "image/png,image/jpeg,image/gif,image/webp,image/avif", multiple: true });
    const form = el("form", {},
       field("Title", input("title", { required: true, maxlength: 120, value: old?.title })),
       field("Description", el("textarea", { name: "description", required: true, rows: 5, maxlength: 12000 }, old?.description)),
       el("div", { class: "fields" },
         field("Event date", input("date", { type: "date", value: old?.date || today(), required: true })),
         field("Category", select("category", categoryOptions, old?.category || "Life")),
         field("Location", input("location", { maxlength: 120, value: old?.location })),
         field("People (comma separated)", input("people", { maxlength: 950, value: old?.people?.join(", ") })),
         field("Tags (comma separated)", input("tags", { maxlength: 650, value: old?.tags.join(", ") })),
         field("Importance", select("importance", importanceOptions, old?.importance || 3))
       ),
       field("External link", input("url", { type: "url", maxlength: 2048, value: old?.url })),
       field("Images", images),
       el("p", { class: "meta" }, imageHint),
       existing,
       el("div", { class: "row" },
         el("button", { type: "submit", class: "primary" }, "Save memory"),
         link("Cancel", old ? "#memory/" + encodeURIComponent(id) : "#memories"))
    );
    if (old) {
       ctx.images(id).then(files => {
         if (!existing.isConnected) return;
         files.forEach(({name}, index) => {
           const row = el("div", { class: "row" }, el("span", {}, name),
             action("Remove image", () => { removed.add(index); row.remove(); }, ctx));
           existing.append(row);
         });
       }).catch(error => ctx.notify(error.message));
    }
    form.addEventListener("submit", event => {
       event.preventDefault();
       ctx.perform(event.submitter, async () => {
         const memory = makeMemory(new FormData(form), old);
         const kept = old ? (await ctx.images(id)).filter((_, i) => !removed.has(i)) : [];
         const added = [...images.files].map(file => ({ name: file.name, blob: file }));
         const files = [...kept, ...added];
         checkImages(files);
         await ctx.save(memory, files);
         ctx.go(old ? "memory/" + encodeURIComponent(id) : "memories");
       });
    });
    return el("section", {}, el("h1", {}, old ? "Edit memory" : "New memory"), form);
}

export function memoryList(memories, terms = []) {
    if (!memories.length) return empty("No memories here.");
    return el("ul", { class: "items" }, memories.map(memory => el("li", {},
       el("a", { href: "#memory/" + encodeURIComponent(memory.id) }, highlights(memory.title, terms)),
       el("p", { class: "meta" }, highlights([dateLabel(memory.date), memory.category, ...memory.tags,
         ...(memory.people || []), memory.location].filter(Boolean).join(" · "), terms)),
       terms.length ? el("p", {}, highlights(excerpt(memory.description, terms), terms)) : null
    )));
}

function excerpt(text, terms) {
    const positions = terms.map(term => text.toLowerCase().indexOf(term)).filter(index => index >= 0);
    const start = Math.max(0, (positions.length ? Math.min(...positions) : 0) - 35);
    return (start ? "…" : "") + text.slice(start, start + 170) + (text.length > start + 170 ? "…" : "");
}

export function archiveView(ctx, mode = "all") {
    const archived = mode === "archived";
    const favorites = mode === "favorites";
    const memories = ctx.memories.filter(memory =>
       Boolean(memory.archived) === archived && (!favorites || memory.favorite));
    const query = input("query", { type: "search", placeholder: "Title, tag, person or place", maxlength: 160 });
    const { category, tag } = filtersFor(memories);
    const after = input("after", { type: "date" });
    const before = input("before", { type: "date" });
    const results = el("div", { "aria-live": "polite" });
    let timer;

    function update() {
       if (after.value && before.value && after.value > before.value) {
         results.replaceChildren(empty("The end date must come after the start date."));
         return;
       }
       const terms = queryTerms(query.value);
       const filtered = search(memories, query.value,
         { category: category.value, tag: tag.value, after: after.value, before: before.value });
       results.replaceChildren(el("p", { class: "meta" }, filtered.length + " found"),
         memoryList(filtered, terms));
    }
    query.addEventListener("input", () => {
       clearTimeout(timer);
       timer = setTimeout(update, 170);
    });
    for (const control of [category, tag, after, before]) control.addEventListener("change", update);
    update();
    return el("section", {}, el("h1", {}, archived ? "Archived Memories" : favorites ? "Favorites" : "All Memories"),
       el("div", { class: "row" },
         link(archived ? "All Memories" : "View archive", archived ? "#memories" : "#archived"),
         !archived && link("Then vs Now", "#compare")
       ),
       el("div", { class: "filter-bar" },
         field("Search memories", query), field("Category filter", category), field("Tag filter", tag),
         field("From date", after), field("To date", before)
       ), results);
}

export function detailView(ctx, id) {
    const memory = ctx.memories.find(entry => entry.id === id);
    if (!memory) return missing();
    const gallery = el("div", { class: "gallery" });
    ctx.images(id).then(files => {
       if (!gallery.isConnected) return;
       for (const { name, blob } of files) {
         gallery.append(el("img", { src: ctx.imageURL(blob), alt: name, loading: "lazy" }));
       }
    }).catch(error => ctx.notify(error.message));

    return el("article", {},
       link("All Memories", "#memories"),
       el("h1", {}, memory.title),
       el("p", { class: "meta" }, [dateLabel(memory.date), memory.category, ...memory.tags].join(" · ")),
       el("p", { class: "memory-text" }, memory.description),
       memory.location && el("p", {}, "Location: " + memory.location),
       memory.people?.length ? el("p", {}, "People: " + memory.people.join(", ")) : null,
       el("p", { class: "meta" }, "Importance: " + (memory.importance || 3) + "/5"),
       memory.url && el("p", {}, el("a", { href: memory.url, target: "_blank", rel: "noopener noreferrer" }, "Open saved link")),
       gallery,
       el("div", { class: "row" },
         link("Edit", "#edit/" + encodeURIComponent(id), "button"),
         action(memory.favorite ? "Remove favorite" : "Favorite", async () => {
           await ctx.save({ ...memory, favorite: !memory.favorite });
           ctx.render();
         }, ctx),
         action("Duplicate", async () => {
           const copy = { ...memory, id: crypto.randomUUID(), createdAt: Date.now(), lastViewedAt: 0, lastSurfacedAt: 0, dismissedAt: 0,
             title: memory.title.slice(0, 113) + " (copy)", archived: false };
           await ctx.save(copy, await ctx.images(id));
           ctx.go("memory/" + encodeURIComponent(copy.id));
         }, ctx),
         action(memory.archived ? "Restore" : "Archive", async () => {
           await ctx.save({ ...memory, archived: !memory.archived });
           ctx.go(memory.archived ? "memories" : "archived");
         }, ctx),
         action("Delete", async () => {
           if (!confirm("Delete this memory and its images?")) return;
           await ctx.remove(id);
           ctx.go("memories");
         }, ctx))
    );
}

export function overviewView(ctx) {
    const active = ctx.memories.filter(memory => !memory.archived);
    return el("section", {}, el("h1", {}, "Overview"),
       el("p", { class: "meta" }, active.length + " memories"),
       link("Quick capture", "#capture", "button"),
       el("h2", {}, "Recent memories"),
       memoryList([...active].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)));
}
