import { byEventDate } from "./memory.js";
import {
    filtersFor,
    lower,
    matchesFilters,
    queryTerms
} from "./search.js";
import { memoryLink } from "./archive.js";
import {
    action,
    el,
    empty,
    field,
    select
} from "./ui.js";

const stopWords = new Set("about after again also and because been before being could from have into just like more only over same some that their them then there they this through today very want were what when where which while will with would your".split(" "));

function features(memory) {
    return {
       tags: new Set(memory.tags.map(lower)),
       people: new Set((memory.people || []).map(lower)),
       locations: new Set(memory.location ? [lower(memory.location)] : []),
       topics: new Set(queryTerms(memory.title)
         .filter(word => word.length >= 4 && !stopWords.has(word))),
       keywords: new Set(queryTerms(memory.description)
         .filter(word => word.length >= 4 && !stopWords.has(word))),
    };
}

function shared(a, b) {
    return [...a].filter(value => b.has(value)).sort();
}

function similarity(a, b) {
    const signals = [
       ["Tags", 4, shared(a.tags, b.tags)],
       ["People", 5, shared(a.people, b.people)],
       ["Place", 3, shared(a.locations, b.locations)],
       ["Title topics", 2, shared(a.topics, b.topics)],
       ["Description words", 1, shared(a.keywords, b.keywords).slice(0, 6)],
    ];
    return {
       score: signals.reduce((sum, [, weight, values]) => sum + weight * Math.min(4, values.length), 0),
       reasons: signals.filter(([, , values]) => values.length)
         .map(([label, , values]) => label + ": " + values.join(", ")),
    };
}

function svg(tag, attrs) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
}

function drawGraph(center, related, featureIndex, choose) {
    const chart = svg("svg", { viewBox: "0 0 640 400", class: "constellation", role: "group", "aria-label": "Connected memories" });
    const vertices = [center, ...related.map(entry => entry.memory)].map((memory, i, all) => {
       const angle = (i - 1) * 2 * Math.PI / Math.max(1, all.length - 1) - Math.PI / 2;
       return { memory, x: i ? 320 + Math.cos(angle) * 224 : 320,
         y: i ? 200 + Math.sin(angle) * 139 : 200 };
    });
    for (let i = 0; i < vertices.length; i++) {
       for (let j = i + 1; j < vertices.length; j++) {
         const a = vertices[i], b = vertices[j];
         const { score } = similarity(featureIndex.get(a.memory.id), featureIndex.get(b.memory.id));
         if (score >= 2) chart.append(svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y,
           class: i === 0 ? "selected-edge" : "graph-edge" }));
       }
    }
    for (const [i, { memory, x, y }] of vertices.entries()) {
       const group = svg("g", { tabindex: "0", role: "button", "aria-label": memory.title,
         class: i === 0 ? "graph-node selected" : "graph-node" });
       const dot = svg("circle", { cx: x, cy: y, r: i ? 9 : 12 });
       const label = svg("text", { x, y: y + 26, "text-anchor": "middle" });
       label.textContent = memory.title.length > 17 ? memory.title.slice(0, 16) + "…" : memory.title;
       group.append(dot, label);
       group.addEventListener("click", () => choose(memory.id));
       group.addEventListener("keydown", event => {
         if (event.key === "Enter" || event.key === " ") {
           event.preventDefault();
           const holder = chart.parentElement;
           choose(memory.id);
           holder?.focus();
         }
       });
       chart.append(group);
    }
    return chart;
}

export function graphView(ctx) {
    const active = byEventDate(ctx.memories.filter(memory => !memory.archived));
    const heading = el("h1", {}, "Constellations");
    if (!active.length) return el("section", {}, heading, empty("Capture a memory to see its connections."));
    const featureIndex = new Map(active.map(memory => [memory.id, features(memory)]));
    const { category, tag } = filtersFor(active);
    const source = select("source", active.map(memory => [memory.id, memory.title]), active[0].id);
    const results = el("div", { tabindex: "-1" });

    function choose(id) {
       source.value = id;
       update();
    }

    function update() {
       const filtered = active.filter(memory => matchesFilters(memory, { category: category.value, tag: tag.value }));
       if (!filtered.length) {
         source.disabled = true;
         results.replaceChildren(empty("No memories match these filters."));
         return;
       }
       const center = filtered.find(memory => memory.id === source.value) || filtered[0];
       source.disabled = false;
       source.replaceChildren(...filtered.map(memory => el("option", { value: memory.id }, memory.title)));
       source.value = center.id;
       const related = filtered.filter(memory => memory.id !== center.id).map(memory => ({
         memory, ...similarity(featureIndex.get(center.id), featureIndex.get(memory.id)),
       })).filter(entry => entry.score >= 2).sort((a, b) => b.score - a.score).slice(0, 10);
       results.replaceChildren(drawGraph(center, related, featureIndex, choose),
         el("h2", {}, "Connections"), el("p", {}, memoryLink(center)),
         related.length ? el("ul", { class: "items" }, related.map(({memory, score, reasons}) =>
           el("li", {},
             el("div", { class: "row" }, memoryLink(memory), action("Focus graph", () => choose(memory.id), ctx)),
             el("p", { class: "meta" }, reasons.join(" · ") + " · Score " + score)
           ))) : empty("This memory has no connections that match the filters."));
    }
    for (const control of [category, tag, source]) control.addEventListener("change", update);
    update();
    return el("section", {}, heading, el("div", { class: "filter-bar" },
       field("Focus memory", source), field("Category filter", category), field("Tag filter", tag)),
       results);
}
