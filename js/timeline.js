import { byEventDate, validDate } from "./memory.js";
import { filtersFor, matchesFilters } from "./search.js";
import { memoryLink } from "./archive.js";
import {
    el,
    empty,
    input,
    field,
    select,
    dateLabel,
    today
} from "./ui.js";

const levels = [["year", "Year"], ["month", "Month"], ["day", "Day"]];
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" });

function anchorFor(date, level) {
    const year = date.slice(0, 4);
    const month = date.slice(5, 7);
    return level === "year" ? year + "-01-01" : level === "month" ? year + "-" + month + "-01" : date;
}

function shift(date, level, amount) {
    const anchor = new Date(anchorFor(date, level) + "T00:00:00Z");
    if (level === "year") anchor.setUTCFullYear(anchor.getUTCFullYear() + amount);
    else if (level === "month") anchor.setUTCMonth(anchor.getUTCMonth() + amount);
    else anchor.setUTCDate(anchor.getUTCDate() + amount);
    const next = anchor.toISOString().slice(0, 10);
    return validDate(next) ? next : date;
}

function groups(memories, level) {
    const result = new Map();
    for (const memory of byEventDate(memories)) {
       const key = level === "year" ? memory.date.slice(0, 7) : memory.date;
       if (!result.has(key)) result.set(key, []);
       result.get(key).push(memory);
    }
    return result;
}

function groupLabel(key) {
    if (key.length === 10) return dateLabel(key);
    return monthLabel.format(new Date(key + "-01T00:00:00Z"));
}

export function timelineView(ctx) {
    const active = ctx.memories.filter(memory => !memory.archived);
    const { category, tag } = filtersFor(active);
    const date = input("jump", { type: "date", value: byEventDate(active)[0]?.date || today() });
    const level = select("level", levels, "year");
    const previous = el("button", { type: "button" }, "Previous");
    const next = el("button", { type: "button" }, "Next");
    const results = el("div", { "aria-live": "polite" });
    const years = [...new Set(active.map(memory => memory.date.slice(0, 4)))].sort().reverse();
    const year = select("year", [["", "Jump to a saved year"], ...years.map(value => [value, value])]);

    function update() {
       if (!validDate(date.value)) {
         results.replaceChildren(empty("Enter a date to browse."));
         return;
       }
       const size = { year: 4, month: 7, day: 10 }[level.value];
       const period = date.value.slice(0, size);
       const selected = active.filter(memory => memory.date.startsWith(period) &&
         matchesFilters(memory, { category: category.value, tag: tag.value }));
       const title = level.value === "year" ? period : groupLabel(period);
       const parts = [el("h2", {}, title)];
       for (const [key, entries] of groups(selected, level.value)) {
         const list = el("ul", { class: "items timeline-items" }, entries.map(memory =>
           el("li", {}, memoryLink(memory), " ", el("span", { class: "meta" }, memory.category),
             memory.importance >= 4 && el("span", { class: "milestone" }, "Milestone"))));
         parts.push(level.value === "day" ? list : el("section", {}, el("h3", {}, groupLabel(key)), list));
       }
       if (!selected.length) parts.push(empty("No memories in this period."));
       results.replaceChildren(...parts);
    }

    for (const [button, amount] of [[previous, -1], [next, 1]]) button.addEventListener("click", () => {
       date.value = shift(validDate(date.value) ? date.value : today(), level.value, amount);
       update();
    });
    year.addEventListener("change", () => {
       if (year.value) {
         date.value = year.value + "-01-01";
         level.value = "year";
         update();
       }
    });
    for (const control of [category, tag, date, level]) control.addEventListener("change", update);
    update();
    return el("section", {}, el("h1", {}, "Timeline"),
       el("div", { class: "filter-bar" }, field("Timeline view", level), field("Jump to date", date),
         field("Saved years", year), field("Category filter", category), field("Tag filter", tag)),
       el("div", { class: "row" }, previous, next), results);
}
