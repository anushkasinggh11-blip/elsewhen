import { getMemories, saveMemory } from "./database.js";
import { link } from "./ui.js";
import { captureView, archiveView, overviewView } from "./archive.js";

const nav = document.querySelector("#nav");
const view = document.querySelector("#view");
const status = document.querySelector("#status");
const pages = {
    overview: overviewView,
    memories: archiveView,
    capture: captureView,
};
const items = [["overview", "Overview"], ["memories", "All Memories"]];
let memories = [];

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
    go,
    perform,
    async save(memory) {
       await saveMemory(memory);
       memories.push(memory);
    },
};

function render() {
    const key = location.hash.slice(1);
    const route = Object.hasOwn(pages, key) ? key : "overview";
    nav.replaceChildren(...items.map(([id, label]) => {
       const item = link(label, "#" + id);
       if (id === route) item.setAttribute("aria-current", "page");
       return item;
    }));
    view.replaceChildren(pages[route](ctx));
    view.focus({ preventScroll: true });
}

async function start() {
    try {
       memories = await getMemories();
       window.addEventListener("hashchange", render);
       render();
    } catch (error) {
       message(error.message || "The archive could not be opened.");
    }
}

start();
