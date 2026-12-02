export function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) {
       if (value !== false && value != null) node.setAttribute(name, value === true ? "" : value);
    }
    for (const child of children.flat(Infinity)) {
       if (child != null && child !== false) node.append(child);
    }
    return node;
}

export function field(text, control) {
    return el("label", {}, text, control);
}

export function select(name, options, value = "") {
    const control = el("select", { name }, options.map(([key, label]) =>
       el("option", { value: key }, label)
    ));
    control.value = value;
    return control;
}

export function input(name, attrs = {}) {
    return el("input", { name, ...attrs });
}

export function link(label, href, kind = "") {
    return el("a", { href, class: kind }, label);
}

export function dateLabel(date) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" })
       .format(new Date(date + "T00:00:00Z"));
}

export function today() {
    const date = new Date();
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function empty(message) {
    return el("p", { class: "empty" }, message);
}

export function action(label, run, ctx, attrs = {}) {
    const button = el("button", { type: "button", ...attrs }, label);
    button.addEventListener("click", () => ctx.perform(button, run));
    return button;
}
