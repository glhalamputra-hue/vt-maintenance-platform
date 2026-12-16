export type BangbooId = 'eous' | 'safety' | 'amillion';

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
  reactionCount: number;
  activeQuote: string;
}

export const BANGBOO_QUOTES: Record<BangbooId, string[]> = {
  eous: ['Ehn-na! ♪', 'En-nah!', 'Ehn-ne-na!'],
  safety: ['Ehn-nu-na! ★', 'Bzz-ehn!', 'Ehn-na OK!'],
  amillion: ['Wa-ta-ta! ⚡', 'Ehn-na-ha!', 'Kaching! ★']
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
    // Freeze horizontal walking while playing click celebration animation
    if (agent.reactTimer > 0) {
      const nextReact = Math.max(0, agent.reactTimer - safeDt);
      return {
        ...agent,
        reactTimer: nextReact,
        walkPhase: agent.walkPhase + safeDt * 12
      };
    }

    // Brief cute idle stop before turning/resuming patrol
    if (agent.pauseTimer > 0) {
      return {
        ...agent,
        pauseTimer: Math.max(0, agent.pauseTimer - safeDt)
      };
    }

    let nextX = agent.x + agent.dir * agent.speed * safeDt;
    let nextDir: 1 | -1 = agent.dir;
    let nextPause = 0;

    if (nextX >= bounds.max) {
      nextX = bounds.max;
      nextDir = -1;
      nextPause = 0.45 + rng() * 0.55;
    } else if (nextX <= bounds.min) {
      nextX = bounds.min;
      nextDir = 1;
      nextPause = 0.45 + rng() * 0.55;
    }

    return {
      ...agent,
      x: nextX,
      dir: nextDir,
      pauseTimer: nextPause,
      walkPhase: agent.walkPhase + safeDt * (agent.speed * 0.72)
    };
  });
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
