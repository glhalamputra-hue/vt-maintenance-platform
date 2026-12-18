export type BangbooId = 'eous' | 'safety' | 'amillion';
export type BangbooSquadCommand = 'rally' | 'boost' | 'snack';

export interface BangbooAgentState {
  id: BangbooId;
  name: string;
  tag: string;
  x: number; // Horizontal percentage along patrol stage (0..100)
  dir: 1 | -1; // 1 = facing/walking right, -1 = facing/walking left
  speed: number; // Percentage units per second
  walkPhase: number; // Radians for bouncy waddle cycle
  pauseTimer: number; // Brief natural rest pause (seconds)
  reactTimer: number; // Active click celebration timer (seconds)
  boostTimer?: number; // Turbo sprint timer (seconds)
  reactionCount: number;
  activeQuote: string;
}

export const BANGBOO_QUOTES: Record<BangbooId, string[]> = {
  eous: ['Ehn-na! ♪', 'En-nah!', 'Ehn-ne-na!'],
  safety: ['Ehn-nu-na! ★', 'Bzz-ehn!', 'Ehn-na OK!'],
  amillion: ['Wa-ta-ta! ⚡', 'Ehn-na-ha!', 'Kaching! ★']
};

export const BANGBOO_RALLY_QUOTES: Record<BangbooId, string> = {
  eous: 'SQUAD GO! ♪',
  safety: 'ALL CLEAR! ★',
  amillion: 'JACKPOT! ⚡'
};

export const BANGBOO_SNACK_QUOTES: Record<BangbooId, string> = {
  eous: 'YUM-NA! ⚡',
  safety: 'POWER UP! ★',
  amillion: 'MINE! ✦'
};

export function createInitialBangboos(): BangbooAgentState[] {
  return [
    {
      id: 'eous',
      name: 'Eous',
      tag: '01',
      x: 18,
      dir: 1,
      speed: 13.5,
      walkPhase: 0,
      pauseTimer: 0,
      reactTimer: 0,
      boostTimer: 0,
      reactionCount: 0,
      activeQuote: BANGBOO_QUOTES.eous[0]
    },
    {
      id: 'safety',
      name: 'Safety',
      tag: 'BLB',
      x: 52,
      dir: -1,
      speed: 10.5,
      walkPhase: 1.9,
      pauseTimer: 0.4,
      reactTimer: 0,
      boostTimer: 0,
      reactionCount: 0,
      activeQuote: BANGBOO_QUOTES.safety[0]
    },
    {
      id: 'amillion',
      name: 'Amillion',
      tag: 'CH',
      x: 82,
      dir: -1,
      speed: 15.2,
      walkPhase: 3.7,
      pauseTimer: 0,
      reactTimer: 0,
      boostTimer: 0,
      reactionCount: 0,
      activeQuote: BANGBOO_QUOTES.amillion[0]
    }
  ];
}

export function stepBangbooPatrol(
  agents: BangbooAgentState[],
  dt: number,
  bounds: { min: number; max: number } = { min: 10, max: 90 },
  rng: () => number = Math.random
): BangbooAgentState[] {
  const safeDt = Math.min(0.08, Math.max(0, dt));

  return agents.map((agent) => {
    const nextBoost = Math.max(0, (agent.boostTimer || 0) - safeDt);
    const speedMultiplier = nextBoost > 0 ? 2.35 : 1;

    // Freeze horizontal walking while playing click celebration animation
    if (agent.reactTimer > 0) {
      const nextReact = Math.max(0, agent.reactTimer - safeDt);
      return {
        ...agent,
        reactTimer: nextReact,
        boostTimer: nextBoost,
        walkPhase: agent.walkPhase + safeDt * 12
      };
    }

    // Brief cute idle stop before turning/resuming patrol (skipped while boosted)
    if (agent.pauseTimer > 0 && nextBoost <= 0) {
      return {
        ...agent,
        pauseTimer: Math.max(0, agent.pauseTimer - safeDt),
        boostTimer: nextBoost
      };
    }

    let nextX = agent.x + agent.dir * agent.speed * speedMultiplier * safeDt;
    let nextDir: 1 | -1 = agent.dir;
    let nextPause = 0;

    if (nextX >= bounds.max) {
      nextX = bounds.max;
      nextDir = -1;
      nextPause = nextBoost > 0 ? 0 : 0.45 + rng() * 0.55;
    } else if (nextX <= bounds.min) {
      nextX = bounds.min;
      nextDir = 1;
      nextPause = nextBoost > 0 ? 0 : 0.45 + rng() * 0.55;
    }

    return {
      ...agent,
      x: nextX,
      dir: nextDir,
      pauseTimer: nextPause,
      boostTimer: nextBoost,
      walkPhase: agent.walkPhase + safeDt * (agent.speed * speedMultiplier * 0.72)
    };
  });
}

/**
 * Steps Bangboo patrol when a snack battery is dropped on the runway:
 * All non-reacting Bangboos sprint toward snackX; first to arrive eats it and celebrates!
 */
export function stepBangbooPatrolWithSnack(
  agents: BangbooAgentState[],
  snackX: number | null,
  dt: number,
  bounds: { min: number; max: number } = { min: 10, max: 90 },
  rng: () => number = Math.random
): { agents: BangbooAgentState[]; eatenBy: BangbooId | null } {
  if (snackX === null) {
    return {
      agents: stepBangbooPatrol(agents, dt, bounds, rng),
      eatenBy: null
    };
  }

  const safeDt = Math.min(0.08, Math.max(0, dt));
  let eatenBy: BangbooId | null = null;

  const nextAgents = agents.map((agent) => {
    const nextBoost = Math.max(0, (agent.boostTimer || 0) - safeDt);
    if (agent.reactTimer > 0) {
      return {
        ...agent,
        reactTimer: Math.max(0, agent.reactTimer - safeDt),
        boostTimer: nextBoost,
        walkPhase: agent.walkPhase + safeDt * 12
      };
    }

    const delta = snackX - agent.x;
    const chaseSpeed = agent.speed * 2.4;
    const stepDist = chaseSpeed * safeDt;

    if (!eatenBy && Math.abs(delta) <= Math.max(5.2, stepDist)) {
      eatenBy = agent.id;
      return {
        ...agent,
        x: Math.max(bounds.min, Math.min(bounds.max, snackX)),
        dir: delta >= 0 ? (1 as const) : (-1 as const),
        pauseTimer: 0,
        reactTimer: 1.55,
        boostTimer: Math.max(nextBoost, 1.5),
        reactionCount: agent.reactionCount + 1,
        activeQuote: BANGBOO_SNACK_QUOTES[agent.id]
      };
    }

    const dir: 1 | -1 = delta >= 0 ? 1 : -1;
    const nextX = Math.max(bounds.min, Math.min(bounds.max, agent.x + dir * stepDist));
    return {
      ...agent,
      x: nextX,
      dir,
      pauseTimer: 0,
      boostTimer: nextBoost,
      walkPhase: agent.walkPhase + safeDt * (chaseSpeed * 0.78)
    };
  });

  return { agents: nextAgents, eatenBy };
}

export function triggerBangbooReaction(
  agents: BangbooAgentState[],
  targetId: BangbooId,
  durationSec = 1.45
): BangbooAgentState[] {
  return agents.map((agent) => {
    if (agent.id !== targetId) return agent;
    const quotes = BANGBOO_QUOTES[agent.id];
    const nextQuote = quotes[agent.reactionCount % quotes.length];
    return {
      ...agent,
      reactTimer: durationSec,
      pauseTimer: 0,
      dir: agent.dir === 1 ? -1 : 1,
      reactionCount: agent.reactionCount + 1,
      activeQuote: nextQuote
    };
  });
}

export function triggerSquadRally(
  agents: BangbooAgentState[],
  durationSec = 1.65
): BangbooAgentState[] {
  return agents.map((agent) => ({
    ...agent,
    reactTimer: durationSec,
    pauseTimer: 0,
    reactionCount: agent.reactionCount + 1,
    activeQuote: BANGBOO_RALLY_QUOTES[agent.id]
  }));
}

export function triggerSquadBoost(
  agents: BangbooAgentState[],
  durationSec = 3.8
): BangbooAgentState[] {
  return agents.map((agent) => ({
    ...agent,
    pauseTimer: 0,
    boostTimer: durationSec,
    activeQuote: 'TURBO! ⚡'
  }));
}

// Command event bus so Command Palette can drive Bangboo Bay actions
type BangbooCommandListener = (cmd: BangbooSquadCommand) => void;
const bangbooCommandListeners = new Set<BangbooCommandListener>();

export function dispatchBangbooCommand(cmd: BangbooSquadCommand): void {
  bangbooCommandListeners.forEach((listener) => {
    try {
      listener(cmd);
    } catch {
      // ignore
    }
  });
}

export function subscribeBangbooCommands(listener: BangbooCommandListener): () => void {
  bangbooCommandListeners.add(listener);
  return () => {
    bangbooCommandListeners.delete(listener);
  };
}
