export type FighterActionState = 'walk' | 'stance' | 'punch' | 'kick' | 'bow' | 'hit' | 'dead';

export enum GameState {
  INTRO_CLIMB = 0,
  PLAYING = 1,
  DEAD = 2,
  VICTORY = 3,
  KICKED_BY_PRINCESS = 4
}

export type DeathReason =
  | 'none'
  | 'unprepared_walk'
  | 'bowing_attacked'
  | 'hp_depleted'
  | 'princess_kicked';

export interface EnemyConfig {
  maxHp: number;
  color: string;
  name: string;
  title: string;
  attackIntervalProb: number;
  punchRatio: number;
}
