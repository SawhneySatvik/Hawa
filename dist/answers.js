import { airStamp } from "./air.js";
import { level } from "./model.js";

// Measurements and reported outcomes belong to the brief. Send routine-choice questions to inference.
export function answerFromBrief(question, { city, air, timing, impact }) {
  const q = question.toLowerCase();
  if (
    /\b(can(?:not|[’']t) breathe|severe difficulty breathing|chest pain)\b/.test(
      q,
    )
  )
    return {
      title: "Get urgent medical help",
      text: "If someone is experiencing these symptoms now, seek emergency medical care. The household planner can help with routine changes once immediate care is arranged.",
    };
  if (/\b(medication|medicine|inhaler|dosage|diagnos\w*)\b/.test(q))
    return {
      title: "Ask a qualified clinician",
      text: "A clinician or pharmacist can advise on symptoms, treatment and medicines. Hawa can help plan a trip, an activity or an indoor routine.",
    };
  if (
    /\b(best time|what time|which hour|when (?:can|could|should) (?:we|i) (?:go|leave)|trip timing|departure window)\b/.test(
      q,
    )
  )
    return {
      title: "Your selected departure window",
      text:
        timing +
        " Change the departure and flexibility in Trip timing to compare another window.",
      section: "timing",
    };
  if (
    /\b(my impact|our impact|what (?:have|did) (?:we|i) (?:change|do|save)|how many (?:trips|minutes))\b/.test(
      q,
    )
  )
    return {
      title: "Today’s reported changes in " + city,
      text:
        impact.counts.reduce((a, b) => a + b, 0) +
        " actions marked today. Confirmed details: " +
        impact.trips +
        " separate motor trips cancelled and " +
        impact.minutes +
        " outdoor minutes moved indoors.",
      section: "impact",
    };
  if (
    /\b(what(?:[’']s| is) (?:the |my |today.s )?(?:aqi|air quality)|current (?:aqi|air quality)|pm2[.]5 reading)\b/.test(
      q,
    )
  )
    return {
      title: city + " air brief",
      text:
        airStamp(air, city) +
        ". US AQI " +
        air.aq +
        " · " +
        level(air.aq) +
        ". PM₂.₅ is " +
        air.pm +
        " µg/m³. City-centre conditions can differ from your street.",
    };
  return null;
}
