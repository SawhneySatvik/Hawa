import { answerFromBrief } from "./answers.js";
import { $, dialog, element } from "./ui.js";

async function selectAction(brief, eligible, signal) {
  const post = async (url, data) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal,
    });
    return res.ok ? await res.json() : null;
  };
  let answer = await post("/api/plan", brief);
  if (
    answer?.provider === "self-hosted" ||
    (!answer && !["127.0.0.1", "localhost"].includes(location.hostname))
  ) {
    $("answer-status").textContent = "Google FLAN-T5 is preparing your brief…";
    const ranked = await post("/api/prioritize", {
      question: brief.question,
      allowed: eligible.map((c) => c.group),
    });
    if (!ranked || !Number.isInteger(ranked.category)) throw Error();
    answer = {
      ...ranked,
      id: eligible.find((c) => c.group === ranked.category)?.id,
    };
  }
  const card = eligible.find((c) => c.id === answer?.id);
  if (!card) throw Error();
  return {
    card,
    provider: answer.provider,
    cue: answer.cue && brief.question.includes(answer.cue) ? answer.cue : "",
  };
}

export function openAssistant({
  city,
  profile,
  air,
  cards,
  complete,
  isDone,
  timing,
  impact,
}) {
  dialog(
    "Ask Hawa",
    '<p>Ask about a routine, the city reading or the timing of an essential trip.</p><form id="question"><label class="field">What are you planning around?<textarea required maxlength="280" id="query" rows="3" placeholder="School pickup is fixed. Could I fit in groceries?"></textarea></label><div id="prompts" class="chips"></div><small>Routine questions go to the AI service. Questions about the displayed reading and timing stay in this browser. Leave out personal details.</small><p><button class="primary" id="generate">Make my brief</button></p></form><div id="answer-status" role="status"></div><div id="answer"></div>',
  );
  const excluded = [];
  let lastQuestion = "";
  const cancel = new AbortController();
  $("dialog").addEventListener("close", () => cancel.abort(), { once: true });
  for (const [title, q] of [
    ["School pickup", "School pickup is fixed. Can I fit in groceries?"],
    ["Outdoor play", "What can we do about outdoor play this evening?"],
    ["Dinner", "How can we reduce kitchen smoke at dinner?"],
    ["Trip timing", "When should I leave for an essential errand?"],
  ]) {
    const button = element("button", title);
    button.type = "button";
    button.onclick = () => {
      $("query").value = q;
      $("query").focus();
    };
    $("prompts").append(button);
  }
  async function ask(question) {
    const status = $("answer-status"),
      out = $("answer"),
      submit = $("generate");
    const eligible = cards.filter((c) => !excluded.includes(c.id));
    out.replaceChildren();
    const factual = answerFromBrief(question, {
      city,
      air,
      timing,
      impact: impact(),
    });
    if (factual) {
      status.textContent = "From your household brief";
      const result = element("section", undefined, "result");
      result.append(element("h3", factual.title), element("p", factual.text));
      if (factual.section) {
        const jump = element(
          "button",
          factual.section === "timing"
            ? "Compare departure times"
            : "See today’s changes",
          "text-btn",
        );
        jump.onclick = () => {
          $("dialog").close();
          const target = $(factual.section).querySelector(
            factual.section === "timing" ? "select" : "h2",
          );
          target.tabIndex = factual.section === "timing" ? 0 : -1;
          target.focus();
          target.scrollIntoView({ block: "center" });
        };
        result.append(jump);
      }
      out.append(result);
      return;
    }
    submit.disabled = true;
    status.textContent = "Preparing your household brief…";
    try {
      const { card, provider, cue } = await selectAction(
        { city, profile, aq: air.aq, question, exclude: excluded },
        eligible,
        AbortSignal.any([cancel.signal, AbortSignal.timeout(85000)]),
      );
      if (cancel.signal.aborted) return;
      status.textContent =
        provider +
        " · " +
        (air.mode === "sample" ? "Winter example" : "City model estimate");
      const result = element("section", undefined, "result");
      result.append(element("h3", card.title));
      if (cue) result.append(element("p", "From your question: “" + cue + "”"));
      result.append(
        element("p", card.reason),
        element("p", card.instruction),
        element("p", "Impact · " + card.impact, "why"),
      );
      const done = element(
        "button",
        isDone(card) ? "Done today" : "Mark this as done",
        "primary",
      );
      done.disabled = isDone(card);
      done.onclick = () => {
        complete(card);
        done.textContent = "Done today";
        done.disabled = true;
        status.textContent = "Added to today’s changes.";
      };
      result.append(done);
      if (eligible.length > 1) {
        const another = element("button", "Suggest another change", "text-btn");
        another.onclick = () => {
          excluded.push(card.id);
          ask(lastQuestion);
        };
        result.append(another);
      }
      out.append(result);
      const heading = result.querySelector("h3");
      heading.tabIndex = -1;
      if (document.activeElement !== $("query")) heading.focus();
    } catch {
      if (cancel.signal.aborted) return;
      status.textContent = "AI unavailable · Household plan";
      out.append(
        ...eligible.map((c) => element("p", c.title + ". " + c.instruction)),
      );
    } finally {
      if (!cancel.signal.aborted) submit.disabled = false;
    }
  }
  $("question").onsubmit = (e) => {
    e.preventDefault();
    const q = $("query").value.trim();
    if (!q) {
      $("query").focus();
      return;
    }
    excluded.length = 0;
    lastQuestion = q;
    ask(q);
  };
}
