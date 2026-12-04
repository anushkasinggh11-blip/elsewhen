import { byEventDate } from "./memory.js";
import { lower, words } from "./search.js";
import {
    dateLabel,
    el,
    empty,
    field,
    select
} from "./ui.js";
import { memoryLink } from "./archive.js";

function differences(text, reference, earlier) {
    const counts = new Map();
    for (const word of words(reference)) counts.set(word, (counts.get(word) || 0) + 1);
    const pieces = text.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) || [];
    return pieces.map(piece => {
       const key = words(piece)[0];
       if (!key) return piece;
       const count = counts.get(key) || 0;
       if (count) {
         counts.set(key, count - 1);
         return piece;
       }
       return earlier ? el("del", {}, piece) : el("mark", {}, piece);
    });
}

function goalOrOpinion(text) {
    return (text.match(/[^.!?\n]+[.!?]*/g) || []).map(sentence => sentence.trim())
       .filter(sentence => /\b(goal|plan|hope|want|prefer|think|believe|opinion|feel|intend)\b/i.test(sentence));
}

function comparisonCard(label, memory, other, earlier) {
    const otherLines = new Set(goalOrOpinion(other.description).map(lower));
    const notes = goalOrOpinion(memory.description)
       .filter(sentence => !otherLines.has(lower(sentence)))
       .slice(0, 5);
    return el("section", {},
       el("h2", {}, label), el("p", {}, memoryLink(memory)),
       el("p", { class: "meta" }, dateLabel(memory.date)),
       el("p", { class: "memory-text" }, differences(memory.description, other.description, earlier)),
       el("h3", {}, "Distinct goal or opinion lines"),
       notes.length ? el("ul", {}, notes.map(note => el("li", {}, note))) :
         el("p", { class: "meta" }, "No distinct lines mentioning goals or opinions."));
}

export function compareView(ctx) {
    const memories = byEventDate(ctx.memories.filter(memory => !memory.archived));
    const heading = el("h1", {}, "Then vs Now");
    if (memories.length < 2) return el("section", {}, heading, empty("Capture at least two memories to compare."));
    const options = memories.map(item => [item.id, dateLabel(item.date) + " · " + item.title]);
    const first = select("first", options, memories.at(-1).id);
    const second = select("second", options, memories[0].id);
    const output = el("div");

    function draw() {
       if (first.value === second.value) {
         output.replaceChildren(empty("Choose two different memories."));
         return;
       }
       const pair = [first, second].map(control => memories.find(memory => memory.id === control.value));
       const [then, now] = pair.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
       const tags = then.tags.filter(tag => now.tags.some(other => lower(other) === lower(tag)));
       output.replaceChildren(
         el("p", {}, "Shared tags: " + (tags.join(", ") || "None")),
         el("p", { class: "meta" }, "Crossed-out words occur more often in the earlier entry. Highlighted words occur more often in the later one."),
         el("div", { class: "comparison" }, comparisonCard("Then", then, now, true), comparisonCard("Now", now, then, false))
       );
    }

    first.addEventListener("change", draw);
    second.addEventListener("change", draw);
    draw();
    return el("section", {}, heading,
       el("div", { class: "filter-bar" }, field("First memory", first), field("Second memory", second)), output);
}
