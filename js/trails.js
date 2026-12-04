import { byEventDate } from "./memory.js";
import { lower, search, tagsOf } from "./search.js";
import { memoryList, memoryLink } from "./archive.js";
import {
    dateLabel,
    el,
    empty,
    field,
    input,
    select
} from "./ui.js";

export function popularTags(memories) {
    const counts = new Map();
    for (const memory of memories) {
       for (const tag of memory.tags) {
         const key = lower(tag);
         const entry = counts.get(key) || { name: tag, count: 0 };
         entry.count++;
         counts.set(key, entry);
       }
    }
    return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function trailsView(ctx) {
    const active = ctx.memories.filter(memory => !memory.archived);
    const controls = [["", "Any tag"], ...tagsOf(active)];
    const query = input("topic", { type: "search", placeholder: "e.g. JavaScript", maxlength: 120 });
    const tag = select("tag", controls);
    const results = el("div", { "aria-live": "polite" });

    function update() {
       if (!query.value.trim() && !tag.value) {
         results.replaceChildren(empty("Enter a topic or select one of your tags."));
         return;
       }

       const matches = search(active, query.value, { tag: tag.value });
       const ordered = byEventDate(matches).reverse();
       if (!ordered.length) {
         results.replaceChildren(empty("No memories match this topic."));
         return;
       }
       const first = ordered[0];
       const milestones = ordered.filter(memory => memory.importance >= 4);
       const tags = popularTags(ordered).slice(0, 8);
       const recent = [...ordered].sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
       results.replaceChildren(
         el("h2", {}, "First recorded"),
         el("p", {}, memoryLink(first), " · " + dateLabel(first.date)),
         el("h2", {}, "Chronological progression"),
         memoryList(ordered),
         el("h2", {}, "Milestones"),
         milestones.length ? memoryList(milestones) : empty("No high-importance memories on this trail."),
         el("h2", {}, "Associated tags"),
         tags.length ? el("p", {}, tags.map(item => item.name + " (" + item.count + ")").join(" · ")) :
           empty("There are no tags on these memories."),
         el("h2", {}, "Recently recorded"),
         memoryList(recent)
       );
    }

    const form = el("form", { class: "filter-bar" }, field("Topic", query),
       field("Topic tag", tag), el("button", { type: "submit" }, "Build trail"));
    form.addEventListener("submit", event => { event.preventDefault(); update(); });
    update();
    return el("section", {}, el("h1", {}, "Memory Trails"), form, results);
}
