import { defineScenario } from "@okocraft/paper-e2e";
import { breakTrunk, growTree, leaves, prepareArea } from "./support.ts";

/** BT-001: breaking the trunk makes the unsupported canopy decay quickly. */
export default defineScenario({
  id: "BT-001",
  title: "Leaves that lost their logs decay promptly and completely",
  covers: ["CB-001", "CB-004", "DP-001", "DP-002", "DP-005"],
  bots: ["Alice"],
  async run(env, recorder) {
    await prepareArea(env, "Alice");
    await growTree(env);
    const mark = env.server.mark();
    const before = await leaves(env);
    // A block that is not a leaf, next to the canopy: it must survive.
    await env.setBlock(14, -56, 10, "minecraft:stone");

    await breakTrunk(env, "Alice");
    const decayed = await env.waitUntil(async () => (await leaves(env)) === 0, 20_000);
    const stone = await env.count("stone", [14, -56, 10], [14, -56, 10]);
    recorder.check(
      "BT-001:decay",
      "All leaves of the unsupported canopy are gone within 20 seconds",
      before > 20 && decayed,
      `leaves before=${before}, after=${await leaves(env)}`,
      ["CB-001"],
    );
    recorder.check(
      "BT-001:neighbors",
      "A non-leaf block next to the canopy is untouched",
      stone === 1,
      `stone count=${stone}`,
      ["CB-001"],
    );
    const errors = env.server.errors(mark);
    recorder.check("BT-001:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-001"]);
  },
});
