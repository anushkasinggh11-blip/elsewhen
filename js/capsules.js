import { validDate } from "./memory.js";
import {
    el,
    empty,
    field,
    input,
    today
} from "./ui.js";

const timeLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function validateCapsule(capsule) {
    if (!capsule.title.trim() || capsule.title.length > 120 ||
         !capsule.message.trim() || capsule.message.length > 12000) {
       throw new Error("Enter a capsule title and message.");
    }
    if (!Number.isFinite(capsule.createdAt) || !Number.isFinite(capsule.unlockAt) ||
         capsule.unlockAt <= capsule.createdAt || capsule.unlockAt > 253402300799999) {
       throw new Error("Choose a valid future unlock date.");
    }
}

function createCapsule(data) {
    const date = data.get("unlock");
    if (!validDate(date)) throw new Error("Enter a valid unlock date.");
    const capsule = {
       id: crypto.randomUUID(),
       title: data.get("title").trim(),
       message: data.get("message").trim(),
       createdAt: Date.now(),
       unlockAt: new Date(date + "T00:00:00").getTime(),
    };
    validateCapsule(capsule);
    return capsule;
}

export function countdown(time) {
    const remaining = Math.max(0, Math.ceil((time - Date.now()) / 1000));
    const days = Math.floor(remaining / 86400);
    const hours = Math.floor(remaining / 3600) % 24;
    const minutes = Math.floor(remaining / 60) % 60;
    return days + "d " + hours + "h " + minutes + "m " + (remaining % 60) + "s";
}

export function capsulesView(ctx) {
    const form = el("form", {},
       field("Capsule title", input("title", { required: true, maxlength: 120 })),
       field("Message", el("textarea", { name: "message", required: true, maxlength: 12000, rows: 5 })),
       field("Unlock date", input("unlock", { type: "date", min: today(), required: true })),
       el("button", { type: "submit", class: "primary" }, "Seal capsule"));
    form.addEventListener("submit", event => {
       event.preventDefault();
       ctx.perform(event.submitter, async () => {
         await ctx.saveCapsule(createCapsule(new FormData(form)));
         ctx.render();
         ctx.notify("Capsule sealed.");
       });
    });

    const capsules = [...ctx.capsules].sort((a,b) => a.unlockAt - b.unlockAt);
    const rows = capsules.map(capsule => ({
       capsule, state: el("p", { class: "meta" }), message: el("p", { class: "memory-text", hidden: true }),
    }));
    const list = el("ul", { class: "items" }, rows.map(({capsule, state, message}) =>
       el("li", {}, el("strong", {}, capsule.title),
         el("p", { class: "meta" }, "Created " + timeLabel.format(capsule.createdAt) +
           " · Opens " + timeLabel.format(capsule.unlockAt)), state, message)));
    const pending = new Set(rows);

    function tick() {
       for (const row of pending) {
         if (row.capsule.unlockAt <= Date.now()) {
           row.state.textContent = "Unlocked";
           row.message.textContent = row.capsule.message;
           row.message.hidden = false;
           pending.delete(row);
         } else {
           row.state.textContent = "Unlocks in " + countdown(row.capsule.unlockAt);
         }
       }
    }
    tick();
    if (pending.size) {
       const timer = setInterval(() => {
         if (!list.isConnected || !pending.size) clearInterval(timer);
         else tick();
       }, 1000);
    }

    return el("section", {}, el("h1", {}, "Future Capsules"), form,
       el("h2", {}, "Your capsules"), rows.length ? list : empty("No capsules yet."));
}
