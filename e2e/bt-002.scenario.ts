import { scenario } from "@okocraft/paper-e2e";
import { DECAY_TIMEOUT_MS, TRUNK, breakTrunk, growTree, leaves, prepareArea } from "./support.ts";

const PERSISTENT = { from: [18, -58, 18], to: [20, -56, 20] } as const;
/** Leaves of a 3x3x3 block of player-placed (persistent) leaves. */
const PERSISTENT_COUNT = 27;
/** A third tree that loses its trunk: its canopy must decay, which shows that decay is observable here. */
const CONTROL_TREE = { x: 22, z: 10 } as const;
const CONTROL_CANOPY = { from: [20, -58, 8], to: [24, -56, 12] } as const;
/**
 * After the control tree has decayed, any decay of the other canopies would have shown too (the plugin acts
 * 8 ticks after a break, then 2 ticks per cascade step).
 */
const OBSERVE_MS = 3_000;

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
    await growTree(env, CONTROL_TREE, 2);
    const controlBefore = await env.count(
      "oak_leaves",
      [...CONTROL_CANOPY.from],
      [...CONTROL_CANOPY.to],
    );
    const canopyBefore = await leaves(env);
    const persistentBefore = await env.count(
      "oak_leaves",
      [...PERSISTENT.from],
      [...PERSISTENT.to],
    );

    await t.step(
      "Alice breaks the log next to the persistent leaves, the whole trunk of one of two adjacent trees, and the trunk of a third tree",
      async () => {
        await env.teleport("Alice", 16, -60, 19);
        await alice.dig(17, -57, 19);
        await env.teleport("Alice", TRUNK.x + 2, -60, TRUNK.z + 2);
        await breakTrunk(env, "Alice");
        await env.teleport("Alice", CONTROL_TREE.x + 2, -60, CONTROL_TREE.z + 2);
        await breakTrunk(env, "Alice", CONTROL_TREE);
        const controlDecayed = await env.waitUntil(
          async () =>
            (await env.count("oak_leaves", [...CONTROL_CANOPY.from], [...CONTROL_CANOPY.to])) === 0,
          DECAY_TIMEOUT_MS,
        );
        t.check({
          key: "decay-control",
          title: "A canopy that lost its trunk decays in this scenario (decay is observable)",
          observed: { controlBefore, controlDecayed },
          expect: {
            "the control canopy had leaves": controlBefore > 20,
            "the control canopy decayed": controlDecayed,
          },
        });
        await t.checkAbsent({
          key: "stay",
          title:
            "Persistent leaves, and leaves that still have a log within reach (the second trunk holds the canopy), are not removed",
          control: "decay-control",
          window: { ms: OBSERVE_MS, reason: "the control canopy decayed within this time" },
          observe: async () => ({
            persistentBefore,
            persistentAfter: await env.count(
              "oak_leaves",
              [...PERSISTENT.from],
              [...PERSISTENT.to],
            ),
            canopyBefore,
            canopyAfter: await leaves(env),
          }),
          expect: (o) => ({
            "the block of persistent leaves was complete": o.persistentBefore === PERSISTENT_COUNT,
            "no persistent leaf was removed": o.persistentAfter === PERSISTENT_COUNT,
            "the canopy had leaves": o.canopyBefore > 0,
            "no canopy leaf was removed": o.canopyAfter === o.canopyBefore,
          }),
        });
      },
    );
  },
});
