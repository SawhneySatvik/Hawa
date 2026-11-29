export const $ = (id) => document.getElementById(id);
export function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
export function setOptions(select, entries) {
  select.replaceChildren(
    ...entries.map(([label, value]) => new Option(label, value)),
  );
}
export function dialog(title, html) {
  $("panel").innerHTML = html;
  const heading = element("h2", title);
  heading.id = "dialog-title";
  heading.tabIndex = -1;
  $("panel").prepend(heading);
  $("dialog").showModal();
  heading.focus();
}
let timer;
export function notice(text) {
  $("notice").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => {
    $("notice").textContent = "";
  }, 5000);
}
