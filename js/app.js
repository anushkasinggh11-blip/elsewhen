import { overviewView } from "./overview.js";
import {
    applyPreferences,
    getPreferences,
    savePreferences,
    settingsView
} from "./settings.js";
import { capsulesView } from "./capsules.js";
import { compareView } from "./compare.js";
import { forgottenView } from "./forgotten.js";
import { trailsView } from "./trails.js";
import { graphView } from "./graph.js";
import { timelineView } from "./timeline.js";
import {
    getMemories,
    saveMemory,
    getImages,
    deleteMemory,
    getCapsules,
    saveCapsule
} from "./database.js";
import { link } from "./ui.js";
import { captureView, archiveView, detailView } from "./archive.js";

const nav = document.querySelector("#nav");
const view = document.querySelector("#view");
const status = document.querySelector("#status");
const pages = {
    overview: overviewView,
    memories: ctx => archiveView(ctx),
    capture: captureView,
    edit: captureView,
    memory: detailView,
    timeline: timelineView,
    graph: graphView,
    trails: trailsView,
    forgotten: forgottenView,
    compare: compareView,
    capsules: capsulesView,
    settings: settingsView,
    archived: ctx => archiveView(ctx, "archived"),
    favorites: ctx => archiveView(ctx, "favorites"),
};
const items = [["overview", "Overview"], ["memories", "All Memories"], ["timeline", "Timeline"], ["graph", "Constellations"], ["trails", "Memory Trails"], ["forgotten", "Forgotten Drawer"], ["capsules", "Future Capsules"], ["favorites", "Favorites"], ["settings", "Settings"]];
const objectURLs = [];
let memories = [];
let capsules = [];

function go(route) {
    location.hash = route;
}

function message(text) {
    status.textContent = text;
    status.hidden = !text;
}

async function perform(button, work) {
    if (button) button.disabled = true;
    message("");
    try {
       await work();
    } catch (error) {
       message(error.message || "Something went wrong. Try again.");
    } finally {
       if (button) button.disabled = false;
    }
}

const ctx = {
    get memories() { return memories; },
    get capsules() { return capsules; },
    async saveCapsule(capsule) {
       await saveCapsule(capsule);
       capsules.push(capsule);
    },
    go,
    perform,
    render,
    notify: message,
    reload: loadArchive,
    images: getImages,
    imageURL(blob) {
       const url = URL.createObjectURL(blob);
       objectURLs.push(url);
       return url;
    },
    async save(memory, images) {
       await saveMemory(memory, images);
       const index = memories.findIndex(entry => entry.id === memory.id);
       if (index < 0) memories.push(memory);
       else memories[index] = memory;
    },
    async remove(id) {
       await deleteMemory(id);
       memories = memories.filter(entry => entry.id !== id);
    },
};

function render() {
    objectURLs.splice(0).forEach(url => URL.revokeObjectURL(url));
    const [key, rawId] = location.hash.slice(1).split("/");
    const route = Object.hasOwn(pages, key) ? key : "overview";
    const id = rawId && /^[a-z0-9-]+$/i.test(rawId) ? rawId : undefined;
    const current = ["memory", "edit", "archived"].includes(route) ? "memories" : route;
    nav.replaceChildren(...items.map(([id, label]) => {
       const item = link(label, "#" + id);
       if (id === current) item.setAttribute("aria-current", "page");
       return item;
    }));
    view.replaceChildren(pages[route](ctx, id));
    view.focus({ preventScroll: true });
}

function showRoute() {
    render();
    const [route, id] = location.hash.slice(1).split("/");
    if (route !== "memory") return;
    const memory = memories.find(entry => entry.id === id);
    if (memory) perform(null, () => ctx.save({ ...memory, lastViewedAt: Date.now() }));
}

async function loadArchive() {
    [memories, capsules] = await Promise.all([getMemories(), getCapsules()]);
}

const toggle = document.querySelector("#sidebar-toggle");
toggle.addEventListener("click", () => perform(toggle, () => {
    const preferences = getPreferences();
    savePreferences({ ...preferences, collapsed: !preferences.collapsed });
}));

async function start() {
    try {
       applyPreferences(getPreferences());
       await loadArchive();
       window.addEventListener("hashchange", showRoute);
       showRoute();
    } catch (error) {
       message(error.message || "The archive could not be opened.");
    }
}

start();
