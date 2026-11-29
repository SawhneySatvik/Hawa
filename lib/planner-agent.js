import {
  BaseAgent,
  FunctionTool,
  InMemoryRunner,
  createEvent,
} from "@google/adk";
import { cities } from "../dist/model.js";
import { z } from "zod";
import { compareConstrained, parseConstraints } from "../dist/constraints.js";

const minute = z.number().int().min(0).max(1439);
const limits = z
  .object({
    earliest: minute.optional(),
    latest: minute.optional(),
    pickup: minute.optional(),
  })
  .strict();
export const plannerInput = z
  .object({
    question: z.string().trim().min(1).max(280),
    previous: limits.default({}),
    city: z.enum(Object.keys(cities)),
    mode: z.enum(["sample", "model"]),
  })
  .strict();
const extract = new FunctionTool({
  name: "read_time_constraints",
  description: "Read explicit departure and school pickup times.",
  parameters: z.object({ question: z.string().max(280) }),
  execute: ({ question }) => parseConstraints(question),
});
class DeparturePlanner extends BaseAgent {
  constructor(air, previous) {
    super({ name: "departure_planner" });
    this.air = air;
    this.previous = previous;
  }
  async *runAsyncImpl(context) {
    const args = { question: context.userContent.parts[0].text };
    const parsed = await extract.runAsync({ args });
    const compare = new FunctionTool({
      name: "compare_forecast_hours",
      description: "Compare only hours inside confirmed limits.",
      parameters: limits,
      execute: (bounds) => compareConstrained(this.air, bounds),
    });
    const arrival =
      /\b(?:finish|arrive|return|be back|be home)\s+(?:by|before)\b/i.test(
        args.question,
      );
    const result =
      arrival && parsed.latest != null
        ? {
            clarify: true,
            bounds: parsed,
            best: null,
            count: 0,
            text: "That is a finish or arrival deadline. What is the latest time you can depart, after allowing time for the trip? Give a departure time so we can compare the forecast.",
          }
        : parsed.clarify || !Object.keys(parsed).length
          ? {
              clarify: true,
              text: "Please give a departure window or a fixed pickup time, including am/pm or a 24-hour time. For example, ‘I can leave from 4 pm.’",
            }
          : await compare.runAsync({ args: { ...this.previous, ...parsed } });
    yield createEvent({
      author: this.name,
      invocationId: context.invocationId,
      content: { role: "model", parts: [{ text: JSON.stringify(result) }] },
    });
  }
}
export async function runPlanner(air, question, previous = {}) {
  const runner = new InMemoryRunner({
    agent: new DeparturePlanner(air, previous),
    appName: "hawa",
  });
  try {
    for await (const event of runner.runEphemeral({
      userId: "household",
      newMessage: { role: "user", parts: [{ text: question }] },
    })) {
      if (
        event.author === "departure_planner" &&
        event.content?.parts?.[0]?.text
      )
        return JSON.parse(event.content.parts[0].text);
    }
    throw Error("Incomplete planner run");
  } finally {
    await runner.close();
  }
}
