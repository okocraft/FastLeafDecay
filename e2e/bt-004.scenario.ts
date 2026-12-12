import { scenario } from "@okocraft/paper-e2e";
import { STAY_WINDOW_MS, TRUNK, breakTrunk, growTree, leaves, prepareArea } from "./support.ts";

const DECAY_EVENT = "org.bukkit.event.block.LeavesDecayEvent";
/** The leaves that touch the trunk: the only ones the plugin looks at, because a cancelled decay does not cascade. */
const TRUNK_RING = {
  from: [TRUNK.x - 1, -58, TRUNK.z - 1],
  to: [TRUNK.x + 1, -55, TRUNK.z + 1],
} as const;
/** A cancelled decay does not cascade, so a leaf of the ring is queued at most once; more means the plugin retries in a loop. */
const MAX_EVENTS_PER_LEAF = 1;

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
    const ring = await env.count("oak_leaves", [...TRUNK_RING.from], [...TRUNK_RING.to]);
    const mark = env.server.mark();

    await t.step("Alice breaks the trunk while another plugin cancels every decay", async () => {
      await breakTrunk(env, "Alice");
      await t.checkAbsent({
        key: "kept",
        title:
          "No leaf of the canopy is removed after 10 seconds (the cancelled events of `received` show the plugin tried to decay them)",
        control: "received",
        window: {
          ms: STAY_WINDOW_MS,
          reason: "without the cancelling plugin the canopy is gone within seconds (BT-001)",
        },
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
        observed: { cancelledEvents: cancelled, leavesAtTrunk: ring },
        expect: {
          "leaves touch the trunk": ring > 0,
          "a bounded number of events": cancelled <= ring * MAX_EVENTS_PER_LEAF,
        },
      });
    });
  },
});
