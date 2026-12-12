import { scenario } from "@okocraft/paper-e2e";
import { TRUNK, growTree, leaves, prepareArea } from "./support.ts";

const PERSISTENT = { from: [18, -58, 18], to: [20, -56, 20] } as const;
/** Leaves of a 3x3x3 block of player-placed (persistent) leaves. */
const PERSISTENT_COUNT = 27;
/** Long enough for the decay of BT-001 to have finished if it applied here. */
const OBSERVE_MS = 8_000;

export default scenario({
  id: "BT-002",
  title: "Supported and persistent leaves are not removed",
  bots: ["Alice"],
  async run(env, t) {
    const alice = env.bot("Alice");
    await prepareArea(env, "Alice");
    await growTree(env, TRUNK, 2);
    // A second trunk keeps the canopy supported after the first one is broken.
    await env.fill([TRUNK.x + 1, -60, TRUNK.z], [TRUNK.x + 1, -57, TRUNK.z], "minecraft:oak_log");
    // Player-placed leaves (persistent) with a trigger log next to them.
    await env.fill(
      [...PERSISTENT.from],
      [...PERSISTENT.to],
      "minecraft:oak_leaves[persistent=true]",
    );
    await env.setBlock(17, -57, 19, "minecraft:oak_log");
    const supportedBefore = await leaves(env);
    const persistentBefore = await env.count(
      "oak_leaves",
      [...PERSISTENT.from],
      [...PERSISTENT.to],
    );

    await t.step(
      "Alice breaks the log next to the persistent leaves, and one of two trunks",
      async () => {
        await env.teleport("Alice", 16, -60, 19);
        await alice.dig(17, -57, 19);
        await env.teleport("Alice", TRUNK.x + 2, -60, TRUNK.z + 2);
        await alice.dig(TRUNK.x, -60, TRUNK.z);
        await t.pause(OBSERVE_MS, "decay would have finished within this time (see BT-001)");

        const persistentAfter = await env.count(
          "oak_leaves",
          [...PERSISTENT.from],
          [...PERSISTENT.to],
        );
        const supportedAfter = await leaves(env);
        t.check({
          key: "persistent",
          title: "Persistent leaves stay after the log next to them is broken",
          observed: { persistentBefore, persistentAfter },
          expect: {
            "the block of persistent leaves was complete": persistentBefore === PERSISTENT_COUNT,
            "none was removed": persistentAfter === PERSISTENT_COUNT,
          },
        });
        t.check({
          key: "supported",
          title:
            "Leaves that still have a log within reach stay (the second trunk holds the canopy); BT-001 is the control that decay is observable",
          observed: { canopyBefore: supportedBefore, canopyAfter: supportedAfter },
          expect: {
            "the canopy had leaves": supportedBefore > 0,
            "no leaf was removed": supportedAfter === supportedBefore,
          },
        });
      },
    );
  },
});
