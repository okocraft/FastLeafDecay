import { scenario } from "@okocraft/paper-e2e";
import {
  DECAY_SOUND,
  DECAY_TIMEOUT_MS,
  FEEDBACK_PACKETS,
  breakTrunk,
  growTree,
  leaves,
  prepareArea,
} from "./support.ts";

const STONE = { x: 14, y: -56, z: 10 } as const;

export default scenario({
  id: "BT-001",
  title: "Leaves that lost their logs decay promptly and completely",
  bots: [{ username: "Alice", recordPackets: FEEDBACK_PACKETS }],
  async run(env, t) {
    const alice = env.bot("Alice");
    const sound = await env.learnSound("Alice", DECAY_SOUND);
    alice.clear(); // learning the sound played it once; only what the plugin plays counts below
    await prepareArea(env, "Alice");
    await growTree(env);
    const before = await leaves(env);
    // A block that is not a leaf, next to the canopy: it must survive.
    await env.setBlock(STONE.x, STONE.y, STONE.z, "minecraft:stone");

    await t.step("Alice breaks the trunk", async () => {
      await breakTrunk(env, "Alice");
      const decayed = await env.waitUntil(async () => (await leaves(env)) === 0, DECAY_TIMEOUT_MS);
      const after = await leaves(env);
      const stone = await env.count(
        "stone",
        [STONE.x, STONE.y, STONE.z],
        [STONE.x, STONE.y, STONE.z],
      );
      t.check({
        key: "decay",
        title: "All leaves of the unsupported canopy are gone within 20 seconds",
        observed: { leavesBefore: before, leavesAfter: after },
        expect: { "the tree had a canopy": before > 20, "every leaf decayed in time": decayed },
      });
      const seen = alice.received();
      t.check({
        key: "feedback",
        title: "Decaying leaves show block particles and the quiet break sound",
        observed: { alice: seen },
        expect: {
          "block particles were shown": seen.particles("block") > 0,
          "the break sound was played": seen.sounds(sound) > 0,
        },
      });
      t.check({
        key: "neighbors",
        title: "A non-leaf block next to the canopy is untouched",
        observed: { stoneBlocks: stone },
        expect: { "the stone is still there": stone === 1 },
      });
    });
  },
});
