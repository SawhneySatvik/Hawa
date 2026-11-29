import { $, element } from "./ui.js";
export function attachShareLink(city, mode) {
  const create = $("create-link"),
    result = $("link-result");
  create.onclick = async () => {
    create.disabled = true;
    result.textContent = "Creating a seven-day brief…";
    try {
      const r = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, mode, audience: $("audience").value }),
      });
      if (!r.ok) throw Error();
      const data = await r.json(),
        url = new URL("/planner.html", location.origin);
      url.searchParams.set("brief", data.id);
      const link = element("a", url.href);
      link.href = url.href;
      result.replaceChildren("Seven-day link · ", link);
    } catch {
      result.textContent = "Link unavailable. You can still copy the brief.";
    } finally {
      create.disabled = false;
    }
  };
  $("audience").addEventListener("change", () => result.replaceChildren());
}
export async function showSharedBrief(id) {
  const target = $("shared-inbox");
  const path = "/api/community?id=" + encodeURIComponent(id);
  try {
    const r = await fetch(path);
    const entry = await r.json();
    if (!r.ok) throw Error(entry.code);
    const article = element("article", undefined, "saved-brief"),
      title = element("h3", entry.city + " · " + entry.audience);
    const count = element("p"),
      button = element("button", "Acknowledge this brief", "outline");
    const update = (data) => {
      count.textContent = data.acknowledgements + " acknowledgements";
      button.disabled = Boolean(data.acknowledged);
      if (button.disabled) button.textContent = "Acknowledged";
    };
    update(entry);
    button.onclick = async () => {
      button.disabled = true;
      try {
        const result = await fetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "acknowledge" }),
        });
        if (!result.ok) throw Error();
        update(await result.json());
      } catch {
        button.disabled = false;
        count.textContent = "Could not save. Please retry.";
      }
    };
    article.append(
      title,
      element("p", entry.body),
      element(
        "small",
        "Shared " +
          new Date(entry.created).toLocaleDateString("en-IN") +
          " · Expires " +
          new Date(entry.expires).toLocaleDateString("en-IN"),
      ),
      count,
      button,
    );
    target.replaceChildren(article);
  } catch (error) {
    target.textContent =
      error.message === "links_disabled"
        ? "Shared links are paused. You can copy a community brief from your journal."
        : "This community brief is unavailable or has expired.";
  }
  target.scrollIntoView({ block: "center" });
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
