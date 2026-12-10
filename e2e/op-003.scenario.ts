import { defineScenario } from "@okocraft/paper-e2e";
import { TRUNK, breakTrunk, growTree, leaves, prepareArea } from "./support.ts";

/** BT-003: a world in `ExcludeWorlds` is left to vanilla decay, another world is not. */
export default defineScenario({
  id: "BT-003",
  title: "An excluded world does not fast-decay while another world does",
  covers: ["CB-003", "DP-002", "DP-003"],
  bots: ["Alice"],
  // Only the plugin may change the leaves: vanilla random ticks would decay (and fire LeavesDecayEvent for) them too.
  setupCommands: ["gamerule random_tick_speed 0"],
  files: { "plugins/FastLeafDecay/config.yml": "ExcludeWorlds:\n  - world_nether\n" },
  async run(env, recorder) {
    const mark = env.server.mark();
    // Overworld: not excluded, decays quickly.
    await prepareArea(env, "Alice");
    await growTree(env);
    await breakTrunk(env, "Alice");
    const overworldDecayed = await env.waitUntil(async () => (await leaves(env)) === 0, 20_000);

    // The nether: excluded. The same tree on a platform, the same time window.
    const nether = "minecraft:the_nether";
    const top = 64; // the nether has no negative heights: build above a stone platform
    await env.inWorld(nether, "forceload add 0 0 24 24");
    await env.inWorld(nether, "gamerule random_tick_speed 0"); // a game rule applies to one dimension
    await env.fill([4, top - 1, 4], [16, top - 1, 16], "minecraft:stone", { world: nether });
    await env.fill([4, top, 4], [16, top + 8, 16], "minecraft:air", { world: nether });
    await env.fill([TRUNK.x, top, TRUNK.z], [TRUNK.x, top + 3, TRUNK.z], "minecraft:oak_log", { world: nether });
    await env.fill([TRUNK.x - 3, top + 2, TRUNK.z - 3], [TRUNK.x + 3, top + 6, TRUNK.z + 3], "minecraft:oak_leaves[persistent=false]", { world: nether, mode: "keep" });
    await env.teleport("Alice", TRUNK.x + 2, top, TRUNK.z + 2, { world: nether });
    const netherLeaves = async () =>
      Number(
        (await env.helper(`e2ecount oak_leaves 7 ${top + 2} 7 13 ${top + 6} 13 world_nether`)).find((l) => l.tag === "COUNT")?.fields["value"],
      );
    const before = await netherLeaves();
    for (const y of [top, top + 1, top + 2, top + 3]) {
      await env.bot("Alice").dig(TRUNK.x, y, TRUNK.z);
    }
    const netherDecayed = await env.waitUntil(async () => (await netherLeaves()) === 0, 20_000);
    const after = await netherLeaves();

    recorder.check(
      "BT-003:control",
      "In the overworld (not excluded) the canopy decays within 20 seconds",
      overworldDecayed,
      `overworld leaves after=${await leaves(env)}`,
      ["CB-003"],
    );
    recorder.check(
      "BT-003:excluded",
      "In the excluded nether the same canopy is still complete after the same time",
      before > 20 && !netherDecayed && after === before,
      `nether leaves before=${before}, after=${after}`,
      ["CB-003"],
    );
    const errors = env.server.errors(mark);
    recorder.check("BT-003:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-003"]);
  },
});
