import { defineScenario, sleep } from "@okocraft/paper-e2e";
import { CANOPY, TRUNK, growTree, leaves, prepareArea } from "./support.ts";

/** BT-002: leaves that are still supported, and persistent (player-placed) leaves, stay. */
export default defineScenario({
  id: "BT-002",
  title: "Supported and persistent leaves are not removed",
  covers: ["CB-002", "DP-001", "DP-002"],
  bots: ["Alice"],
  async run(env, recorder) {
    await prepareArea(env, "Alice");
    await growTree(env, TRUNK, 2);
    // A second trunk keeps the canopy supported after the first one is broken.
    await env.fill([TRUNK.x + 1, -60, TRUNK.z], [TRUNK.x + 1, -57, TRUNK.z], "minecraft:oak_log");
    // Player-placed leaves (persistent) with a trigger log next to them.
    await env.fill([18, -58, 18], [20, -56, 20], "minecraft:oak_leaves[persistent=true]");
    await env.setBlock(17, -57, 19, "minecraft:oak_log");
    const mark = env.server.mark();
    const supportedBefore = await leaves(env);
    const persistentBefore = await env.count("oak_leaves", [18, -58, 18], [20, -56, 20]);

    await env.teleport("Alice", 16, -60, 19);
    await env.bot("Alice").dig(17, -57, 19);
    await env.teleport("Alice", TRUNK.x + 2, -60, TRUNK.z + 2);
    await env.bot("Alice").dig(TRUNK.x, -60, TRUNK.z);
    await sleep(8000);

    const persistentAfter = await env.count("oak_leaves", [18, -58, 18], [20, -56, 20]);
    const supportedAfter = await leaves(env);
    recorder.check(
      "BT-002:persistent",
      "Persistent leaves stay after the log next to them is broken",
      persistentBefore === 27 && persistentAfter === 27,
      `persistent leaves before=${persistentBefore}, after=${persistentAfter}`,
      ["CB-002"],
    );
    recorder.check(
      "BT-002:supported",
      "Leaves that still have a log within reach stay (the second trunk holds the canopy); BT-001 is the control that decay is observable",
      supportedBefore > 0 && supportedAfter === supportedBefore,
      `canopy leaves before=${supportedBefore}, after=${supportedAfter}, canopy=${JSON.stringify(CANOPY)}`,
      ["CB-002"],
    );
    const errors = env.server.errors(mark);
    recorder.check("BT-002:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-002"]);
  },
});
