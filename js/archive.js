import { categoryOptions, makeMemory, byEventDate } from "./memory.js";
import {
    el,
    field,
    input,
    select,
    link,
    empty,
    dateLabel,
    today
} from "./ui.js";

export function captureView(ctx) {
    const form = el("form", {},
       field("Title", input("title", { required: true, maxlength: 120 })),
       field("Description", el("textarea", {
         name: "description", required: true, rows: 5, maxlength: 12000
       })),

       el("div", { class: "fields" },
         field("Event date", input("date", { type: "date", value: today(), required: true })),
         field("Category", select("category", categoryOptions, "Life"))
       ),
       field("Tags (comma separated)", input("tags", { maxlength: 650 })),
       el("button", { type: "submit", class: "primary" }, "Save memory")
    );

    form.addEventListener("submit", event => {
       event.preventDefault();
       ctx.perform(event.submitter, async () => {
         await ctx.save(makeMemory(new FormData(form)));
         ctx.go("memories");
       });
    });
    return el("section", {}, el("h1", {}, "New memory"), form);
}

export function memoryList(memories) {
    if (!memories.length) return empty("No memories yet.");

    return el("ul", { class: "items" }, memories.map(memory => el("li", {},
       el("strong", {}, memory.title),
       el("p", { class: "meta" }, [dateLabel(memory.date), memory.category, ...memory.tags].join(" · ")),
       el("p", {}, memory.description)
    )));
}

export function archiveView(ctx) {
    return el("section", {}, el("h1", {}, "All Memories"), memoryList(byEventDate(ctx.memories)));
}

export function overviewView(ctx) {
    return el("section", {}, el("h1", {}, "Overview"),
       el("p", { class: "meta" }, ctx.memories.length + " memories"),
       link("Quick capture", "#capture", "button"),
       el("h2", {}, "Recent memories"),
       memoryList([...ctx.memories].slice(-5).reverse()));
}
