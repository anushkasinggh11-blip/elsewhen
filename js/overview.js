import { byEventDate } from "./memory.js";
import { memoryList, memoryLink } from "./archive.js";
import { forgottenCandidates } from "./forgotten.js";
import { popularTags } from "./trails.js";
import {
    dateLabel,
    el,
    empty,
    link
} from "./ui.js";

let resurfacedID;
const unlockDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function overviewView(ctx) {
    const active = ctx.memories.filter(memory => !memory.archived);
    const recent = [...active].sort((a,b) => b.createdAt - a.createdAt).slice(0,5);
    const timeline = byEventDate(active).slice(0,4);
    const candidates = forgottenCandidates(active);
    const resurfaced = candidates.find(entry => entry.memory.id === resurfacedID) ||
       candidates[Math.floor(Math.random() * candidates.length)];
    resurfacedID = resurfaced?.memory.id;
    const upcoming = ctx.capsules.filter(capsule => capsule.unlockAt > Date.now())
       .sort((a,b) => a.unlockAt - b.unlockAt).slice(0,4);
    const tags = popularTags(active).slice(0,8);
    const count = ctx.memories.length;
    const archived = count - active.length;

    return el("section", {}, el("h1", {}, "Overview"),
       el("div", { class: "row" },
         el("p", { class: "meta" }, count + (count === 1 ? " memory" : " memories") +
           (archived ? " · " + archived + " archived" : "")),
         link("Quick capture", "#capture", "button")),
       el("div", { class: "overview-grid" },
         el("section", {},
           el("h2", {}, "Recently added"), memoryList(recent), link("All Memories", "#memories")),
         el("section", {},
           el("h2", {}, "Timeline preview"),
           timeline.length ? el("ul", { class: "items" }, timeline.map(memory =>
             el("li", {}, el("p", { class: "meta" }, dateLabel(memory.date)), memoryLink(memory)))) :
             empty("Your saved event dates appear here."),
           link("Browse timeline", "#timeline")),
         el("section", {},
           el("h2", {}, "Resurfaced memory"),
           resurfaced ? el("div", {}, memoryLink(resurfaced.memory), el("p", {}, resurfaced.explanation)) :
             empty("Older memories will appear here."),
           link("Forgotten Drawer", "#forgotten")),
         el("section", {},
           el("h2", {}, "Upcoming capsules"),
           upcoming.length ? el("ul", { class: "items" }, upcoming.map(capsule =>
             el("li", {}, el("strong", {}, capsule.title),
               el("p", { class: "meta" }, "Opens " + unlockDate.format(capsule.unlockAt))))) :
             empty("No upcoming capsules."),
           link("Future Capsules", "#capsules")),
         el("section", {},
           el("h2", {}, "Frequently used tags"),
           tags.length ? el("p", {}, tags.map(tag => tag.name + " (" + tag.count + ")").join(" · ")) :
             empty("Add tags when you capture memories."),
           link("Explore trails", "#trails"))
       ));
}
