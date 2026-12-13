import type { E2eEnv } from "@okocraft/paper-e2e";

/**
 * How long the plugin gets to decay a canopy that lost its logs. By the plugin's own delays it takes about
 * a second (BreakDelay 8 ticks, then DecayDelay 2 ticks per cascade step over a handful of steps); the rest is a margin
 * for a slow runner.
 */
export const DECAY_TIMEOUT_MS = 20_000;

/** How long a "the leaves must stay" check watches the canopy: many times the decay time above. */
export const STAY_WINDOW_MS = 10_000;

/** The packets of the plugin's feedback: block particles and the quiet break sound. */
export const FEEDBACK_PACKETS = /world_particles|sound_effect/;

export const DECAY_SOUND = "minecraft:block.grass.break";

export const TRUNK = { x: 10, z: 10 } as const;
/** The canopy cuboid of {@link growTree}, for counting leaves. */
export const CANOPY: { from: [number, number, number]; to: [number, number, number] } = {
  from: [7, -58, 7],
  to: [13, -54, 13],
};

/**
 * Builds a tree the way world generation does: a four-log trunk and naturally decaying
 * (`persistent=false`) leaves around its top. Console `setblock` fires no player events, so
 * building does not start a decay by itself.
 */
export async function growTree(
  env: E2eEnv,
  at: { x: number; z: number } = TRUNK,
  radius = 3,
): Promise<void> {
  const { x, z } = at;
  await env.fill([x, -60, z], [x, -57, z], "minecraft:oak_log");
  await env.fill(
    [x - radius, -58, z - radius],
    [x + radius, -56 + radius - 2, z + radius],
    "minecraft:oak_leaves[persistent=false]",
    { mode: "keep" },
  );
}

export async function leaves(env: E2eEnv): Promise<number> {
  return env.count("oak_leaves", CANOPY.from, CANOPY.to);
}

/** Opens the area to bots: loaded chunks, and a creative player standing next to the trunk. */
export async function prepareArea(env: E2eEnv, player: string): Promise<void> {
  env.server.command("minecraft:forceload add 0 0 24 24");
  env.server.command(`minecraft:gamemode creative ${player}`);
  await env.teleport(player, TRUNK.x + 2, -60, TRUNK.z + 2);
}

/** Breaks the trunk from the bottom up, as a player does. */
export async function breakTrunk(
  env: E2eEnv,
  player: string,
  at: { x: number; z: number } = TRUNK,
): Promise<void> {
  for (const y of [-60, -59, -58, -57]) {
    await env.bot(player).dig(at.x, y, at.z);
  }
}
