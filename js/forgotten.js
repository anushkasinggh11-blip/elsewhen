import { action, el, empty } from "./ui.js";
import { memoryLink } from "./archive.js";

const day = 86400000;

function age(now, timestamp) {
    return Math.max(0, Math.floor((now - timestamp) / day));
}

export function forgottenCandidates(memories, now = Date.now()) {
    const results = [];
    for (const memory of memories) {
       const eventAge = age(now, new Date(memory.date + "T00:00:00Z").getTime());
       const captureAge = age(now, memory.createdAt);
       const lastViewed = memory.lastViewedAt ? age(now, memory.lastViewedAt) : Math.max(eventAge, captureAge);
       const lastShown = memory.lastSurfacedAt ? age(now, memory.lastSurfacedAt) : Infinity;
       if (memory.archived || memory.dismissedAt || Math.max(eventAge, captureAge) < 90 ||
           lastViewed < 30 || lastShown < 45) continue;
       const ageText = captureAge >= 90 ? "You created this " + captureAge + " days ago" :
         "This happened " + eventAge + " days ago";
       const revisit = memory.lastViewedAt ? " and you last opened it " + lastViewed + " days ago." :
         " and you haven't opened it yet.";
       const importance = memory.importance || 3;
       results.push({ memory, explanation: ageText + revisit,
         score: Math.min(3650, Math.max(eventAge, captureAge)) / 30 + lastViewed / 30 + importance * 4 });
    }
    return results.sort((a,b) => b.score - a.score);
}

export function forgottenView(ctx) {
    const candidates = forgottenCandidates(ctx.memories).slice(0, 3);
    const list = el("ul", { class: "items" });
    const placeholder = empty("Nothing to resurface yet. Older memories appear here when you haven't opened them recently.");

    for (const { memory, explanation } of candidates) {
       const current = () => ctx.memories.find(entry => entry.id === memory.id);
       let favorite;
       favorite = action(memory.favorite ? "Remove favorite" : "Favorite", async () => {
         const record = current();
         if (!record) return;
         await ctx.save({ ...record, favorite: !record.favorite });
         favorite.textContent = record.favorite ? "Favorite" : "Remove favorite";
       }, ctx);
       const row = el("li", {}, memoryLink(memory), el("p", {}, explanation),
         el("div", { class: "row" }, favorite, action("Dismiss", async () => {
           const record = current();
           if (record) await ctx.save({ ...record, dismissedAt: Date.now() });
           row.remove();
           if (!list.children.length) list.replaceWith(placeholder);
         }, ctx)));
       list.append(row);
    }

    if (candidates.length) queueMicrotask(() => {
       if (!list.isConnected) return;
       ctx.perform(null, async () => {
         for (const { memory } of candidates) {
           const record = ctx.memories.find(entry => entry.id === memory.id);
           if (record) await ctx.save({ ...record, lastSurfacedAt: Date.now() });
         }
       });
    });
    return el("section", {}, el("h1", {}, "Forgotten Drawer"), candidates.length ? list : placeholder);
}
