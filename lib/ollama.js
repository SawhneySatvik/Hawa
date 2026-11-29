const labels = ["transport", "exercise", "housework"];
const examples = [
  ["I can collect the parcel on the way back from work.", "transport"],
  [
    "My grandmother usually stretches at the park. What could she change?",
    "exercise",
  ],
  ["What could I do while making lunch?", "housework"],
];

export function localRequest(question, cards) {
  const messages = [
    {
      role: "system",
      content:
        "Categorize the decision the person asks about. transport: getting places, buying groceries, combining errands, pickup, public transit. exercise: sports, play and workouts. housework: preparing a meal, reducing indoor smoke and cleaning. Reply with the JSON string of an available category.",
    },
  ];
  for (const [prompt, label] of examples) {
    messages.push(
      { role: "user", content: prompt },
      { role: "assistant", content: JSON.stringify(label) },
    );
  }
  messages.push({ role: "user", content: question });
  return {
    model: process.env.OLLAMA_MODEL || "qwen3:0.6b",
    messages,
    stream: false,
    think: false,
    format: { type: "string", enum: cards.map((c) => labels[c.group]) },
    options: { temperature: 0, num_predict: 16 },
  };
}
export function localSelection(content, cards) {
  const label = JSON.parse(content);
  const selected = cards.find((c) => labels[c.group] === label);
  if (!selected) throw Error("Invalid local category");
  return { id: selected.id, cue: "" };
}
