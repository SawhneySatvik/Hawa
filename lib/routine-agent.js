import { BaseLlm, InMemoryRunner, LlmAgent } from "@google/adk";
import { localRequest, localSelection } from "./ollama.js";
class LocalRoutineModel extends BaseLlm {
  constructor(cards) {
    super({ model: process.env.OLLAMA_MODEL || "qwen3:0.6b" });
    this.cards = cards;
  }
  async *generateContentAsync(request) {
    const question = request.contents.at(-1).parts[0].text;
    const response = await fetch("http://127.0.0.1:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(localRequest(question, this.cards)),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw Error("Routine inference unavailable");
    const answer = localSelection(
      (await response.json()).message.content,
      this.cards,
    );
    yield {
      content: { role: "model", parts: [{ text: JSON.stringify(answer) }] },
    };
  }
}
export async function rankRoutine(brief) {
  const agent = new LlmAgent({
    name: "routine_editor",
    model: new LocalRoutineModel(brief.cards),
    description:
      "Select an eligible household routine for the user's question.",
  });
  const runner = new InMemoryRunner({ appName: "hawa", agent });
  try {
    for await (const event of runner.runEphemeral({
      userId: "household",
      newMessage: { role: "user", parts: [{ text: brief.question }] },
    }))
      if (event.author === agent.name && event.content?.parts?.[0]?.text)
        return JSON.parse(event.content.parts[0].text);
    throw Error("Incomplete routine run");
  } finally {
    await runner.close();
  }
}
