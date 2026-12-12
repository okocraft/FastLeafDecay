import { scenario, type E2eEnv } from "@okocraft/paper-e2e";
import { DECAY_TIMEOUT_MS, TRUNK, breakTrunk, growTree, leaves, prepareArea } from "./support.ts";

const NETHER = "minecraft:the_nether";
/** The nether has no negative heights: the tree stands on a stone platform at this height. */
const TOP = 64;

async function netherLeaves(env: E2eEnv): Promise<number> {
  const lines = await env.helper(
    `e2ecount oak_leaves 7 ${TOP + 2} 7 13 ${TOP + 6} 13 world_nether`,
  );
  return Number(lines.find((line) => line.tag === "COUNT")?.fields["value"]);
}

/** The same tree as the overworld's, on a platform in the nether. */
async function growNetherTree(env: E2eEnv): Promise<void> {
  await env.inWorld(NETHER, "forceload add 0 0 24 24");
  await env.inWorld(NETHER, "gamerule random_tick_speed 0"); // a game rule applies to one dimension
  await env.fill([4, TOP - 1, 4], [16, TOP - 1, 16], "minecraft:stone", { world: NETHER });
  await env.fill([4, TOP, 4], [16, TOP + 8, 16], "minecraft:air", { world: NETHER });
  await env.fill([TRUNK.x, TOP, TRUNK.z], [TRUNK.x, TOP + 3, TRUNK.z], "minecraft:oak_log", {
    world: NETHER,
  });
  await env.fill(
    [TRUNK.x - 3, TOP + 2, TRUNK.z - 3],
    [TRUNK.x + 3, TOP + 6, TRUNK.z + 3],
    "minecraft:oak_leaves[persistent=false]",
    { world: NETHER, mode: "keep" },
  );
}

export default scenario({
  id: "BT-003",
  title: "An excluded world does not fast-decay while another world does",
  bots: ["Alice"],
  // Only the plugin may change the leaves: vanilla random ticks would decay (and fire LeavesDecayEvent for) them too.
  setupCommands: ["gamerule random_tick_speed 0"],
  files: { "plugins/FastLeafDecay/config.yml": "ExcludeWorlds:\n  - world_nether\n" },
  async run(env, t) {
    await t.step("Alice breaks the trunk of a tree in the overworld", async () => {
      await prepareArea(env, "Alice");
      await growTree(env);
      await breakTrunk(env, "Alice");
      const decayed = await env.waitUntil(async () => (await leaves(env)) === 0, DECAY_TIMEOUT_MS);
      t.check({
        key: "control",
        title: "In the overworld (not excluded) the canopy decays within 20 seconds",
        observed: { leavesAfter: await leaves(env) },
        expect: { "the canopy decayed": decayed },
      });
    });

    await t.step("Alice breaks the trunk of the same tree in the excluded nether", async () => {
      await growNetherTree(env);
      await env.teleport("Alice", TRUNK.x + 2, TOP, TRUNK.z + 2, { world: NETHER });
      const before = await netherLeaves(env);
      for (const y of [TOP, TOP + 1, TOP + 2, TOP + 3]) {
        await env.bot("Alice").dig(TRUNK.x, y, TRUNK.z);
      }
      await t.checkAbsent({
        key: "excluded",
        title: "In the excluded nether the same canopy is still complete after the same time",
        control: "control",
        window: {
          ms: DECAY_TIMEOUT_MS,
          reason: "the overworld canopy decayed within this time (the control)",
        },
        observe: async () => ({ leavesBefore: before, leavesAfter: await netherLeaves(env) }),
        expect: (o) => ({
          "the tree had a canopy": o.leavesBefore > 20,
          "no leaf was removed": o.leavesAfter === o.leavesBefore,
        }),
      });
    });
  },
});
