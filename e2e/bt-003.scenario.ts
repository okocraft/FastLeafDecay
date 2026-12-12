import { scenario, type E2eEnv } from "@okocraft/paper-e2e";
import {
  DECAY_SOUND,
  DECAY_TIMEOUT_MS,
  FEEDBACK_PACKETS,
  TRUNK,
  breakTrunk,
  growTree,
  leaves,
  prepareArea,
} from "./support.ts";

const NETHER = "minecraft:the_nether";
/** The nether has no negative heights: the tree stands on a stone platform at this height. */
const TOP = 64;

const NETHER_CANOPY = { from: [7, TOP + 2, 7], to: [13, TOP + 6, 13] } as const;
const NETHER_TRUNK = { from: [TRUNK.x, TOP, TRUNK.z], to: [TRUNK.x, TOP + 3, TRUNK.z] } as const;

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
  bots: [{ username: "Alice", recordPackets: FEEDBACK_PACKETS }],
  // Only the plugin may change the leaves: vanilla random ticks would decay (and fire LeavesDecayEvent for) them too.
  setupCommands: ["gamerule random_tick_speed 0"],
  files: { "plugins/FastLeafDecay/config.yml": "ExcludeWorlds:\n  - world_nether\n" },
  async run(env, t) {
    const alice = env.bot("Alice");
    const sound = await env.learnSound("Alice", DECAY_SOUND);
    alice.clear(); // learning the sound played it once; only what the plugin plays counts below
    await t.step("Alice breaks the trunk of a tree in the overworld", async () => {
      await prepareArea(env, "Alice");
      await growTree(env);
      const leavesBefore = await leaves(env);
      await breakTrunk(env, "Alice");
      const decayed = await env.waitUntil(async () => (await leaves(env)) === 0, DECAY_TIMEOUT_MS);
      const seen = alice.received();
      t.check({
        key: "control",
        title:
          "In the overworld (not excluded) the canopy decays within 20 seconds, with particles and the break sound",
        observed: { leavesBefore, leavesAfter: await leaves(env), alice: seen },
        expect: {
          "the tree had a canopy": leavesBefore > 20,
          "the canopy decayed": decayed,
          "block particles were shown": seen.particles("block") > 0,
          "the break sound was played": seen.sounds(sound) > 0,
        },
      });
    });

    await t.step("Alice breaks the trunk of the same tree in the excluded nether", async () => {
      await growNetherTree(env);
      await env.teleport("Alice", TRUNK.x + 2, TOP, TRUNK.z + 2, { world: NETHER });
      const before = await env.count(
        "oak_leaves",
        [...NETHER_CANOPY.from],
        [...NETHER_CANOPY.to],
        "world_nether",
      );
      alice.clear();
      for (const y of [TOP, TOP + 1, TOP + 2, TOP + 3]) {
        await alice.dig(TRUNK.x, y, TRUNK.z);
      }
      const logsLeft = await env.count(
        "oak_log",
        [...NETHER_TRUNK.from],
        [...NETHER_TRUNK.to],
        "world_nether",
      );
      await t.checkAbsent({
        key: "excluded",
        title:
          "In the excluded nether the same canopy is still complete after the same time, with no particles or break sound",
        control: "control",
        window: {
          ms: DECAY_TIMEOUT_MS,
          reason: "the overworld canopy decayed within this time (the control)",
        },
        observe: async () => ({
          leavesBefore: before,
          logsLeft,
          leavesAfter: await env.count(
            "oak_leaves",
            [...NETHER_CANOPY.from],
            [...NETHER_CANOPY.to],
            "world_nether",
          ),
          alice: alice.received(),
        }),
        expect: (o) => ({
          "the tree had a canopy": o.leavesBefore > 20,
          "the trunk was broken": o.logsLeft === 0,
          "no leaf was removed": o.leavesAfter === o.leavesBefore,
          "no block particles": o.alice.particles("block") === 0,
          "no break sound": o.alice.sounds(sound) === 0,
        }),
      });
    });
  },
});
