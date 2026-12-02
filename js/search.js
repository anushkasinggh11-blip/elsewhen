import { categories, byEventDate } from "./memory.js";
import { el, select } from "./ui.js";

export const lower = value => String(value ?? "").toLowerCase();

export function words(text) {
    return lower(text).match(/[\p{L}\p{N}]+/gu) || [];
}

export function queryTerms(query) {
    return [...new Set(words(query))];
}

export function tagsOf(memories) {
    const labels = new Map();
    for (const {tags} of memories) for (const tag of tags) {
       if (!labels.has(lower(tag))) labels.set(lower(tag), tag);
    }
    return [...labels].sort(([, a], [, b]) => a.localeCompare(b));
}

export function filtersFor(memories) {
    return {
       category: select("categoryFilter", [["", "All categories"], ...categories.map(value => [value, value])]),
       tag: select("tagFilter", [["", "All tags"], ...tagsOf(memories)]),
    };
}

export function matchesFilters(memory, { category = "", tag = "", after = "", before = "" } = {}) {
    return (!category || memory.category === category) &&
       (!tag || memory.tags.some(value => lower(value) === lower(tag))) &&
       (!after || memory.date >= after) && (!before || memory.date <= before);
}

function scoreMemory(memory, terms) {
    const fields = [
       [memory.title, 9], [memory.tags.join(" "), 7], [memory.description, 3],
       [memory.category, 4], [(memory.people || []).join(" "), 5], [memory.location, 4],
    ].map(([value, weight]) => [lower(value), new Set(words(value)), weight]);

    let score = 0;
    for (const term of terms) {
       let best = 0;
       for (const [text, tokens, weight] of fields) {
         if (tokens.has(term)) best = Math.max(best, weight * 2);
         else if (text.includes(term)) best = Math.max(best, weight);
       }
       if (!best) return 0;
       score += best;
    }
    return score;
}

export function search(memories, query, filters) {
    const terms = queryTerms(query);
    const filtered = byEventDate(memories.filter(memory => matchesFilters(memory, filters)));
    if (!terms.length) return filtered;
    return filtered.map(memory => [memory, scoreMemory(memory, terms)])
       .filter(([, score]) => score > 0)
       .sort((a, b) => b[1] - a[1])
       .map(([memory]) => memory);
}

export function highlights(text, terms) {
    if (!terms.length) return [text];
    const expression = new RegExp([...terms].sort((a, b) => b.length - a.length).join("|"), "giu");
    const output = [];
    let end = 0;
    for (const match of text.matchAll(expression)) {
       output.push(text.slice(end, match.index), el("mark", {}, match[0]));
       end = match.index + match[0].length;
    }
    output.push(text.slice(end));
    return output;
}
