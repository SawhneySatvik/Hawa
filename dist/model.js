export const cities = {
  Delhi: [28.61, 77.21, 218, 147],
  Mumbai: [19.08, 72.88, 142, 51],
  Bengaluru: [12.97, 77.59, 94, 31],
  Lucknow: [26.85, 80.95, 194, 114],
  Kolkata: [22.57, 88.36, 172, 88],
};
export const options = {
  household: ["Family with children", "Adults", "Older adults"],
  travel: ["Private vehicle", "Public transit", "Walking"],
  cooking: ["Gas", "Electric"],
};
export const category = ["Getting around", "Outdoor time", "At home"];
export function level(a) {
  return a <= 50
    ? "Good"
    : a <= 100
      ? "Moderate"
      : a <= 150
        ? "Unhealthy for sensitive groups"
        : a <= 200
          ? "Unhealthy"
          : a <= 300
            ? "Very unhealthy"
            : "Hazardous";
}
export function actions(p, aq) {
  const trip =
    p.travel === "Private vehicle"
      ? [
          "combine",
          "Combine two errands",
          "Pick up groceries on a journey you already need to make. Skip the separate car or scooter run.",
          "One fewer motor trip means one fewer tailpipe journey.",
        ]
      : p.travel === "Walking"
        ? [
            "route",
            "Use a quieter street",
            "Choose a parallel lane away from dense traffic for an essential walk. Keep the walk short on high-pollution days.",
            "Greater distance from traffic can reduce contact with exhaust.",
          ]
        : [
            "transit",
            "Keep the shared ride",
            "Use your usual bus or train for an essential trip. Wait away from vehicle exhaust where possible.",
            "Sharing an existing service can avoid adding a separate vehicle.",
          ];
  const activity =
    p.household === "Family with children"
      ? "play"
      : p.household === "Older adults"
        ? "gentle movement"
        : "exercise";
  const outside =
    aq > 100
      ? [
          "indoor",
          "Move " + activity + " indoors",
          "Choose a cleaner indoor space for today’s activity. Check local advisories before returning outside.",
          "Moving the session indoors reduces time spent active in outdoor smog.",
        ]
      : [
          "check",
          "Check before heading out",
          "Review your local advisory before outdoor " +
            activity +
            ". Adjust the duration for anyone sensitive to pollution.",
          "Planning around local conditions helps limit exposure during a pollution spike.",
        ];
  const kitchen =
    p.cooking === "Gas"
      ? [
          "steam",
          "Steam instead of frying",
          "Choose steamed idli, dal or another low-smoke dish. Use an externally vented hood if you have one.",
          "Skipping a frying session avoids particles produced by hot oil.",
        ]
      : [
          "dust",
          "Wipe away settled dust",
          "Use a damp cloth on dusty surfaces instead of dry sweeping after cooking.",
          "Damp cleaning traps settled dust and stirs less of it into the air.",
        ];
  return [trip, outside, kitchen];
}
