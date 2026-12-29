export function element(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function button(label, onClick, className = "") {
  const node = element("button", { type: "button", textContent: label, className });
  node.addEventListener("click", onClick);
  return node;
}

export const newTabLink = (href, textContent) => element("a", { href, target: "_blank", rel: "noopener", textContent });
