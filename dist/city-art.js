export const scenes = {
  Delhi: "winter-rooftops",
  Mumbai: "mumbai-skyline",
  Bengaluru: "bengaluru-skyline",
  Lucknow: "lucknow-skyline",
  Kolkata: "kolkata-skyline",
};

export function cityArtwork(photos, label) {
  let requested;
  let photoRevision = 0;

  return async function changePhoto(city) {
    if (requested === city) return;
    requested = city;
    const revision = ++photoRevision;
    const current = photos.querySelector(".in-view");
    if (current.dataset.city === city) {
      photos.hidden = false;
      label.textContent = "Artist’s impression";
      return;
    }
    const next = document.createElement("picture");
    next.dataset.city = city;
    const source = document.createElement("source");
    source.media = "(max-width: 700px) and (orientation: portrait)";
    source.srcset = "/" + city.toLowerCase() + "-portrait.webp";
    const image = new Image();
    image.alt = "";
    next.append(source, image);
    image.src = "/" + scenes[city] + ".webp";
    photos.append(next);
    try {
      await image.decode();
    } catch {
      next.remove();
      if (revision === photoRevision) {
        photos.hidden = true;
        requested = undefined;
        label.textContent = "Artwork unavailable";
      }
      return;
    }
    if (revision !== photoRevision) {
      next.remove();
      return;
    }
    photos.hidden = false;
    label.textContent = "Artist’s impression";
    // Start from the transparent state even when the image was already cached.
    next.getBoundingClientRect();
    next.classList.add("in-view");
    current.classList.remove("in-view");
    setTimeout(() => current.remove(), 720);
  };
}
