import { defineScenario, sleep } from "@okocraft/paper-e2e";
import { CANOPY, breakTrunk, growTree, leaves, prepareArea } from "./support.ts";

/** BT-004: another plugin cancelling LeavesDecayEvent keeps the leaves. */
export default defineScenario({
  id: "BT-004",
  title: "A cancelled LeavesDecayEvent prevents the decay",
  covers: ["CB-004", "DP-004", "DP-005"],
  bots: ["Alice"],
  // Only the plugin may change the leaves: vanilla random ticks would decay (and fire LeavesDecayEvent for) them too.
  setupCommands: ["gamerule random_tick_speed 0"],
  async run(env, recorder) {
    const mark = env.server.mark();
    await prepareArea(env, "Alice");
    const listening = await env.helper("e2elisten org.bukkit.event.block.LeavesDecayEvent");
    const cancelling = await env.helper("e2ecancel org.bukkit.event.block.LeavesDecayEvent");
    await growTree(env);
    const before = await leaves(env);
    await breakTrunk(env, "Alice");
    await sleep(10_000);

    const after = await leaves(env);
    const events = env.server.lines.slice(mark).filter((line) => /E2E EVENT name=LeavesDecayEvent/.test(line));
    const cancelled = env.server.lines.slice(mark).filter((line) => line.includes("E2E CANCELLED")).length;
    recorder.check(
      "BT-004:received",
      "The other plugin receives LeavesDecayEvent for the leaves the plugin tries to decay",
      listening[0]?.tag === "LISTENING" && cancelling[0]?.tag === "CANCELLING" && cancelled > 0,
      `cancelled events=${cancelled}, monitor lines=${events.length}`,
      ["CB-004"],
    );
    recorder.check(
      "BT-004:kept",
      "No leaf of the canopy is removed after 10 seconds (BT-001 is the control that decay is fast)",
      after === before && before > 20,
      `leaves before=${before}, after=${after}, canopy=${JSON.stringify(CANOPY)}`,
      ["CB-004"],
    );
    recorder.check(
      "BT-004:no-storm",
      "The cancelled event is not retried in a storm",
      cancelled < before * 20,
      `${cancelled} events for ${before} leaves`,
      ["CB-004"],
    );
    const errors = env.server.errors(mark);
    recorder.check("BT-004:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-004"]);
  },
});
