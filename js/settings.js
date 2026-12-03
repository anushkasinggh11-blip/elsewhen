import { exportBackup, importBackup } from "./backup.js";
import { mergeSnapshot } from "./database.js";
import {
    action,
    el,
    field,
    input,
    select
} from "./ui.js";

const preferencesKey = "elsewhen.preferences";

export function getPreferences() {
    try {
       const saved = JSON.parse(localStorage.getItem(preferencesKey) || "{}");
       return { theme: saved?.theme === "light" ? "light" : "dark", collapsed: saved?.collapsed === true };
    } catch {
       return { theme: "dark", collapsed: false };
    }
}

export function applyPreferences(preferences) {
    document.documentElement.dataset.theme = preferences.theme;
    document.documentElement.dataset.sidebar = preferences.collapsed ? "collapsed" : "open";
    const toggle = document.querySelector("#sidebar-toggle");
    toggle.setAttribute("aria-expanded", String(!preferences.collapsed));
    toggle.textContent = preferences.collapsed ? "Show menu" : "Hide menu";
}

export function savePreferences(preferences) {
    localStorage.setItem(preferencesKey, JSON.stringify(preferences));
    applyPreferences(preferences);
}

function sampleData() {
    const records = [
       ["sample-js-first", "First JavaScript program", "My goal was to make a page respond to a click.", "2021-01-14", "Learning", ["javascript", "web"], ["Ria"], "Delhi", 3],
       ["sample-js-project", "Built a JavaScript quiz", "I wanted to build something friends could use.", "2021-05-19", "Projects", ["javascript", "web"], ["Ria"], "Delhi", 5],
       ["sample-rail", "First solo train trip", "I packed too much and spent the ride reading a book.", "2022-03-09", "Life", ["travel", "rail"], [], "Jaipur", 4],
    ];
    return {
       images: [], capsules: [],
       memories: records.map(([id, title, description, date, category, tags, people, location, importance]) => ({
         id, title, description, date, category, tags, people, location, importance,
         createdAt: new Date(date + "T12:00:00Z").getTime(), archived: false, favorite: false, url: "",
       })),
    };
}

function labelCounts({ memories, capsules, skipped }) {
    return "Added " + memories + " memories and " + capsules + " capsules. Skipped " + skipped + " existing records.";
}

export function settingsView(ctx) {
    const theme = select("theme", [["dark", "Dark"], ["light", "Light"]], getPreferences().theme);
    const file = input("backup", { type: "file", accept: "application/json,.json", required: true });
    const result = el("p", { role: "status" });
    const importForm = el("form", {}, field("JSON backup file", file),
       el("button", { type: "submit" }, "Import backup"));
    theme.addEventListener("change", () => {
       ctx.perform(null, () => savePreferences({ ...getPreferences(), theme: theme.value }));
    });
    importForm.addEventListener("submit", event => {
       event.preventDefault();
       ctx.perform(event.submitter, async () => {
         const counts = await importBackup(file.files[0]);
         await ctx.reload();
         importForm.reset();
         result.textContent = labelCounts(counts);
       });
    });

    return el("section", {}, el("h1", {}, "Settings"),
       field("Theme", theme),
       el("h2", {}, "Archive backup"),
       el("p", {}, "Backups include your memories, images and capsule messages in a readable JSON file."),
       action("Export backup", exportBackup, ctx), importForm,
       el("h2", {}, "Sample memories"),
       el("p", {}, "Load three sample entries to try search, timelines and connections."),
       action("Load sample memories", async () => {
         const counts = await mergeSnapshot(sampleData());
         await ctx.reload();
         result.textContent = labelCounts(counts);
       }, ctx), result);
}
