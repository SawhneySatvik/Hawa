export const cities = {
  Delhi: { lat: 28.61, lon: 77.21, aq: 218, pm: 147 },
  Mumbai: { lat: 19.08, lon: 72.88, aq: 142, pm: 51 },
  Bengaluru: { lat: 12.97, lon: 77.59, aq: 94, pm: 31 },
  Lucknow: { lat: 26.85, lon: 80.95, aq: 194, pm: 114 },
  Kolkata: { lat: 22.57, lon: 88.36, aq: 172, pm: 88 },
};

export const options = {
  household: ["Family with children", "Adults", "Older adults"],
  travel: ["Private vehicle", "Public transit", "Walking"],
  cooking: ["Gas", "Electric"],
  source: [
    "Choose for my kitchen",
    "Cooking fumes",
    "Settled dust",
    "Incense or candles",
  ],
};

export const fields = {
  household: "Who is the plan for?",
  travel: "Usual way to travel",
  cooking: "Cooking setup",
  source: "Indoor source to address",
};
export const categories = ["Getting around", "Outdoor time", "At home"];

export function household(input) {
  return Object.fromEntries(
    Object.entries(options).map(([key, values]) => [
      key,
      values.includes(input?.[key]) ? input[key] : values[0],
    ]),
  );
}

export function level(aq) {
  const bands = [
    [50, "Good"],
    [100, "Moderate"],
    [150, "Unhealthy for sensitive groups"],
    [200, "Unhealthy"],
    [300, "Very unhealthy"],
  ];
  return bands.find(([limit]) => aq <= limit)?.[1] ?? "Hazardous";
}

const library = {
  combine: [
    "Combine two errands",
    "Pick up groceries on a journey you already need to make. Cancel the separate car or scooter run.",
    "Cancelling a separate drive removes one motor-vehicle trip.",
  ],
  route: [
    "Use a quieter street",
    "For an essential walk, choose a parallel lane away from dense traffic when one is available.",
    "Greater distance from traffic can reduce contact with vehicle exhaust.",
  ],
  transit: [
    "Keep the shared ride",
    "Use your usual bus or train for an essential trip. Wait away from idling vehicles where possible.",
    "Taking an existing service can avoid an extra private vehicle journey.",
  ],
  steam: [
    "Steam instead of frying",
    "Choose steamed idli or another low-smoke meal. If you have an externally vented hood, use it while cooking.",
    "Skipping a frying session avoids particles produced by hot oil.",
  ],
  dust: [
    "Wipe away settled dust",
    "Use a damp cloth or mop on dusty surfaces. Start with the room where people spend the most time.",
    "Damp cleaning picks up dust and reduces how much gets stirred back into the room.",
  ],
  incense: [
    "Keep one room smoke-free",
    "Skip incense or scented candles in the room your household uses most today.",
    "Leaving an item unlit removes that source of combustion particles for the session.",
  ],
};

function card(id, group, reason, content = library[id]) {
  const [title, instruction, impact] = content;
  return { id, group, title, instruction, impact, reason };
}

export function actions(p, aq) {
  const travelId = {
    "Private vehicle": "combine",
    "Public transit": "transit",
    Walking: "route",
  }[p.travel];
  const activity = {
    "Family with children": "play",
    Adults: "exercise",
    "Older adults": "gentle movement",
  }[p.household];
  const sensitive = p.household !== "Adults";
  const elevated = aq > 150 || (sensitive && aq > 100);
  const outdoor = elevated
    ? [
        "Move " + activity + " indoors",
        "Choose a cleaner indoor space for the flexible part of today’s activity. Check local advisories before returning outside.",
        "Time spent active in outdoor smog falls by the minutes you actually move inside.",
      ]
    : [
        "Check before heading out",
        "Review the local advisory before outdoor " +
          activity +
          ". Adjust time and exertion to current conditions.",
        "Checking first helps you respond to a pollution spike before committing to a session.",
      ];
  const homeId =
    {
      "Cooking fumes": "steam",
      "Settled dust": "dust",
      "Incense or candles": "incense",
    }[p.source] ?? (p.cooking === "Gas" ? "steam" : "dust");
  return [
    card(
      travelId,
      0,
      "Your usual travel mode is " + p.travel.toLowerCase() + ".",
    ),
    card(
      elevated ? "indoor" : "check",
      1,
      level(aq) + " on the US AQI scale · " + p.household.toLowerCase() + ".",
      outdoor,
    ),
    card(
      homeId,
      2,
      p.source === "Choose for my kitchen"
        ? "Selected for your " + p.cooking.toLowerCase() + " kitchen."
        : "You chose " + p.source.toLowerCase() + " as your indoor priority.",
    ),
  ];
}

export const audiences = {
  Neighbours:
    "Could we combine an essential errand or pickup where a separate vehicle trip would be cancelled?",
  School:
    "Could we arrange a cleaner indoor option for flexible outdoor games and keep the pickup gate clear of idling vehicles?",
  "Residents’ group":
    "Could we damp-mop the shared entrance and ask drivers to switch off engines while parked?",
};
export function communityBrief(city, day, air, stamp, cards, audience) {
  return [
    city + " community air brief · " + day,
    stamp + " · US AQI " + air.aq + " (" + level(air.aq) + ")",
    "",
    audiences[audience],
    "",
    "Household options",
    ...cards.map((c) => "• " + c.title + ". " + c.impact),
    "",
    "Check official local advisories before changing an essential trip.",
  ].join("\n");
}
