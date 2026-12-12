import { scenario } from "@okocraft/paper-e2e";
import { STAY_WINDOW_MS, breakTrunk, growTree, leaves, prepareArea } from "./support.ts";

const DECAY_EVENT = "org.bukkit.event.block.LeavesDecayEvent";
/** An event cancelled once per leaf is fine; this many per leaf means the plugin retries in a loop. */
const MAX_EVENTS_PER_LEAF = 20;

export default scenario({
  id: "BT-004",
  title: "A cancelled LeavesDecayEvent prevents the decay",
  bots: ["Alice"],
  // Only the plugin may change the leaves: vanilla random ticks would decay (and fire LeavesDecayEvent for) them too.
  setupCommands: ["gamerule random_tick_speed 0"],
  async run(env, t) {
    await prepareArea(env, "Alice");
    const listening = await env.helper(`e2elisten ${DECAY_EVENT}`);
    const cancelling = await env.helper(`e2ecancel ${DECAY_EVENT}`);
    await growTree(env);
    const before = await leaves(env);
    const mark = env.server.mark();

    await t.step("Alice breaks the trunk while another plugin cancels every decay", async () => {
      await breakTrunk(env, "Alice");
      await t.checkAbsent({
        key: "kept",
        title:
          "No leaf of the canopy is removed after 10 seconds (the cancelled events of `received` show the plugin tried to decay them)",
        control: "received",
        window: { ms: STAY_WINDOW_MS, reason: "BT-001 shows the canopy would be gone by now" },
        observe: async () => ({ leavesBefore: before, leavesAfter: await leaves(env) }),
        expect: (o) => ({
          "the tree had a canopy": o.leavesBefore > 20,
          "no leaf was removed": o.leavesAfter === o.leavesBefore,
        }),
      });
      const cancelled = env.server
        .since(mark)
        .filter((line) => line.includes("E2E CANCELLED")).length;
      t.check({
        key: "received",
        title:
          "The other plugin receives LeavesDecayEvent for the leaves the plugin tries to decay",
        observed: {
          listening: listening[0]?.tag,
          cancelling: cancelling[0]?.tag,
          cancelledEvents: cancelled,
        },
        expect: {
          "the listener was installed": listening[0]?.tag === "LISTENING",
          "the canceller was installed": cancelling[0]?.tag === "CANCELLING",
          "events were cancelled": cancelled > 0,
        },
      });
      t.check({
        key: "no-storm",
        title: "The cancelled event is not retried in a storm",
        observed: { cancelledEvents: cancelled, leaves: before },
        expect: { "a bounded number of events": cancelled < before * MAX_EVENTS_PER_LEAF },
      });
    });
  },
});
