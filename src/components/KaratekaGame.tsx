import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameState, FighterActionState, DeathReason } from '../types';
import { sound } from '../audio';
import { Volume2, VolumeX, Tv, RotateCcw, Swords, ShieldAlert, Sparkles, HelpCircle, ArrowRightCircle } from 'lucide-react';

interface Fighter {
  isPlayer: boolean;
  x: number;
  y: number;
  dir: number; // 1 = facing right, -1 = facing left
  maxHp: number;
  hp: number;
  color: string;
  outlineColor: string;
  beltColor: string;
  name: string;
  state: FighterActionState;
  attackTimer: number;
  attackType: 'punch' | 'kick' | null;
  bowTimer: number;
  hitTimer: number;
  walkFrame: number;
  alive: boolean;
  bowed: boolean;
}

export const KaratekaGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // UI state
  const [gameState, setGameState] = useState<GameState>(GameState.INTRO_CLIMB);
  const [currentStage, setCurrentStage] = useState<number>(1);
  const [deathReason, setDeathReason] = useState<DeathReason>('none');
  const [playerHp, setPlayerHp] = useState<number>(7);
  const [playerMaxHp] = useState<number>(7);
  const [enemyHp, setEnemyHp] = useState<number>(4);
  const [enemyMaxHp, setEnemyMaxHp] = useState<number>(4);
  const [playerStateName, setPlayerStateName] = useState<FighterActionState>('walk');
  const [enemyName, setEnemyName] = useState<string>('GUARD (衛兵)');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [soundUnlocked, setSoundUnlocked] = useState<boolean>(false);
  const [crtEnabled, setCrtEnabled] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [hitstopNotice, setHitstopNotice] = useState<string | null>(null);
  const [enemyDefeated, setEnemyDefeated] = useState<boolean>(false);
  const [transitionText, setTransitionText] = useState<string | null>(null);

  // Engine refs (avoid closure latency inside requestAnimationFrame)
  const keysRef = useRef<{ [code: string]: boolean }>({});
  const gameStateRef = useRef<GameState>(GameState.INTRO_CLIMB);
  const currentStageRef = useRef<number>(1);
  const introProgressRef = useRef<number>(0);
  const hitstopTimerRef = useRef<number>(0);
  const screenShakeRef = useRef<number>(0);
  const deathReasonRef = useRef<DeathReason>('none');
  const hitNoticeTimerRef = useRef<number>(0);
  const enemyDefeatedRef = useRef<boolean>(false);
  const autoAdvanceTimerRef = useRef<number>(0);
  const transitionTimerRef = useRef<number>(0);

  // Fighters
  const playerRef = useRef<Fighter>({
    isPlayer: true,
    x: -30,
    y: 290,
    dir: 1,
    maxHp: 7,
    hp: 7,
    color: '#ffffff', // High-contrast crisp pure white gi
    outlineColor: '#09090b', // Deep black contour outline
    beltColor: '#09090b',
    name: 'HERO (主角)',
    state: 'walk',
    attackTimer: 0,
    attackType: null,
    bowTimer: 0,
    hitTimer: 0,
    walkFrame: 0,
    alive: true,
    bowed: false,
  });

  const enemyRef = useRef<Fighter>({
    isPlayer: false,
    x: 650,
    y: 290,
    dir: -1,
    maxHp: 4,
    hp: 4,
    color: '#ea580c', // Bright terracotta orange / brown
    outlineColor: '#09090b',
    beltColor: '#18181b',
    name: 'GUARD (衛兵)',
    state: 'stance',
    attackTimer: 0,
    attackType: null,
    bowTimer: 0,
    hitTimer: 0,
    walkFrame: 0,
    alive: true,
    bowed: false,
  });

  const unlockAudio = useCallback(() => {
    sound.unlock();
    setSoundUnlocked(true);
  }, []);

  const resetEnemyForStage = (stage: number) => {
    const e = enemyRef.current;
    e.x = 640;
    e.dir = -1;
    e.alive = true;
    e.state = 'stance';
    e.attackTimer = 0;
    e.attackType = null;
    e.bowTimer = 0;
    e.hitTimer = 0;
    e.bowed = false;

    if (stage === 1) {
      e.maxHp = 4;
      e.hp = 4;
      e.color = '#ea580c'; // Vibrant terracotta orange guard
      e.name = 'GUARD (衛兵門徒)';
    } else if (stage === 2) {
      e.maxHp = 6;
      e.hp = 6;
      e.color = '#2563eb'; // Vibrant imperial royal blue guard
      e.name = 'ELITE GUARD (精銳侍衛)';
    } else if (stage === 3) {
      e.maxHp = 9;
      e.hp = 9;
      e.color = '#dc2626'; // Deep crimson warlord Akuma
      e.name = 'WARLORD AKUMA (惡魔頭目)';
    }
    setEnemyHp(e.hp);
    setEnemyMaxHp(e.maxHp);
    setEnemyName(e.name);
    setEnemyDefeated(false);
    enemyDefeatedRef.current = false;
    autoAdvanceTimerRef.current = 0;
  };

  const restartGame = useCallback(() => {
    unlockAudio();
    gameStateRef.current = GameState.INTRO_CLIMB;
    introProgressRef.current = 0;
    currentStageRef.current = 1;
    deathReasonRef.current = 'none';
    hitstopTimerRef.current = 0;
    screenShakeRef.current = 0;
    enemyDefeatedRef.current = false;
    autoAdvanceTimerRef.current = 0;
    transitionTimerRef.current = 0;

    const p = playerRef.current;
    p.hp = p.maxHp;
    p.alive = true;
    p.state = 'walk';
    p.attackTimer = 0;
    p.attackType = null;
    p.bowTimer = 0;
    p.hitTimer = 0;
    p.x = -40;
    p.dir = 1;
    p.walkFrame = 0;

    resetEnemyForStage(1);

    setGameState(GameState.INTRO_CLIMB);
    setCurrentStage(1);
    setDeathReason('none');
    setPlayerHp(p.maxHp);
    setPlayerStateName('walk');
    setEnemyDefeated(false);
    setTransitionText(null);
  }, [unlockAudio]);

  const advanceToNextStage = useCallback(() => {
    unlockAudio();
    const current = currentStageRef.current;
    if (current >= 4) return;

    const next = current + 1;
    currentStageRef.current = next;
    setCurrentStage(next);

    // Player recovers health points as reward for surviving the fight
    const p = playerRef.current;
    p.hp = Math.min(p.maxHp, p.hp + 3);
    setPlayerHp(p.hp);
    p.x = 60;
    p.dir = 1;
    p.state = 'walk';
    setPlayerStateName('walk');

    sound.playSound('gate_clear');

    const nextTitle =
      next === 2
        ? '進入 GATE 2 - 精銳侍衛 (ELITE GUARD)'
        : next === 3
        ? '進入 GATE 3 - 魔王惡魔 (WARLORD AKUMA)'
        : '進入 CHAMBER - 麻里子公主的牢房';

    setTransitionText(nextTitle);
    transitionTimerRef.current = 80;

    if (next <= 3) {
      resetEnemyForStage(next);
    } else {
      // Stage 4: Princess Mariko chamber
      const e = enemyRef.current;
      e.alive = false;
      setEnemyDefeated(false);
      enemyDefeatedRef.current = false;
    }
  }, [unlockAudio]);

  // Action handlers
  const handleStanceToggle = useCallback(() => {
    unlockAudio();
    const p = playerRef.current;
    if (gameStateRef.current !== GameState.PLAYING || !p.alive || p.hitTimer > 0 || p.bowTimer > 0) return;

    if (p.state === 'walk') {
      p.state = 'stance';
    } else if (p.state === 'stance') {
      p.state = 'walk';
    }
    setPlayerStateName(p.state);
  }, [unlockAudio]);

  const handleBow = useCallback(() => {
    unlockAudio();
    const p = playerRef.current;
    if (gameStateRef.current !== GameState.PLAYING || !p.alive || p.hitTimer > 0 || p.attackTimer > 0) return;

    p.state = 'bow';
    p.bowTimer = 36;
    sound.playSound('bow');
    setPlayerStateName('bow');

    // If facing enemy and enemy is far enough, enemy may also acknowledge honor
    const e = enemyRef.current;
    if (e.alive && !e.bowed && Math.abs(e.x - p.x) > 130) {
      setTimeout(() => {
        if (e.alive && e.state === 'stance') {
          e.state = 'bow';
          e.bowTimer = 30;
          e.bowed = true;
        }
      }, 150);
    }
  }, [unlockAudio]);

  const handlePunch = useCallback(() => {
    unlockAudio();
    const p = playerRef.current;
    if (gameStateRef.current !== GameState.PLAYING || !p.alive || p.hitTimer > 0 || p.bowTimer > 0) return;
    if (p.state !== 'stance' || p.attackTimer > 0) return;

    p.state = 'punch';
    p.attackType = 'punch';
    p.attackTimer = 18;
    sound.playSound('swing');
    setPlayerStateName('punch');
  }, [unlockAudio]);

  const handleKick = useCallback(() => {
    unlockAudio();
    const p = playerRef.current;
    if (gameStateRef.current !== GameState.PLAYING || !p.alive || p.hitTimer > 0 || p.bowTimer > 0) return;
    if (p.state !== 'stance' || p.attackTimer > 0) return;

    p.state = 'kick';
    p.attackType = 'kick';
    p.attackTimer = 22;
    sound.playSound('swing');
    setPlayerStateName('kick');
  }, [unlockAudio]);

  // Attack hit detection
  const checkAttackHit = (attacker: Fighter, defender: Fighter) => {
    if (!defender.alive) return;
    const dist = Math.abs(attacker.x - defender.x);

    // Range threshold
    const attackRange = attacker.attackType === 'kick' ? 84 : 76;

    if (dist < attackRange) {
      let isLethal = false;
      let damage = attacker.attackType === 'kick' ? 2 : 1;

      // ★ HARDCORE 1984 KARATEKA MECHANICS:
      // 1. If player is in bowing animation: ONE-HIT FATAL KILL!
      // 2. If player is in walking (unprepared) posture: ONE-HIT FATAL KILL!
      if (defender.isPlayer) {
        if (defender.state === 'bow') {
          damage = 999;
          isLethal = true;
          deathReasonRef.current = 'bowing_attacked';
          setDeathReason('bowing_attacked');
        } else if (defender.state === 'walk') {
          damage = 999;
          isLethal = true;
          deathReasonRef.current = 'unprepared_walk';
          setDeathReason('unprepared_walk');
        }
      }

      // 0.05s Hitstop freeze (approx 3 frames at 60fps)
      hitstopTimerRef.current = 0.05;
      screenShakeRef.current = isLethal ? 14 : 8;

      if (isLethal) {
        sound.playSound('lethal');
        setHitstopNotice('【致命破綻！一擊必殺】 0.05s 打擊凍結');
        hitNoticeTimerRef.current = 45;
      } else {
        sound.playSound('hit');
        setHitstopNotice('0.05s 打擊瞬間凍結 (Hitstop)');
        hitNoticeTimerRef.current = 24;
      }

      defender.hp = Math.max(0, defender.hp - damage);
      defender.hitTimer = 15;
      defender.state = 'hit';
      defender.x += attacker.dir * (isLethal ? 24 : 14);

      if (defender.isPlayer) {
        setPlayerHp(defender.hp);
      } else {
        setEnemyHp(defender.hp);
      }

      if (defender.hp <= 0) {
        defender.alive = false;
        defender.state = 'dead';
        sound.playSound('death');

        if (defender.isPlayer) {
          if (!isLethal) {
            deathReasonRef.current = 'hp_depleted';
            setDeathReason('hp_depleted');
          }
          gameStateRef.current = GameState.DEAD;
          setGameState(GameState.DEAD);
        } else {
          // Enemy defeated!
          enemyDefeatedRef.current = true;
          setEnemyDefeated(true);
          autoAdvanceTimerRef.current = 150; // Auto-advance after ~2.5s if player doesn't move
          setTimeout(() => {
            sound.playSound('gate_clear');
          }, 350);
        }
      }
    }
  };

  // Global unlock listeners
  useEffect(() => {
    const handleGlobalInteraction = () => {
      unlockAudio();
    };

    window.addEventListener('pointerdown', handleGlobalInteraction);
    window.addEventListener('touchstart', handleGlobalInteraction);

    return () => {
      window.removeEventListener('pointerdown', handleGlobalInteraction);
      window.removeEventListener('touchstart', handleGlobalInteraction);
    };
  }, [unlockAudio]);

  // Keyboard listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      unlockAudio();
      keysRef.current[e.code] = true;

      if (e.code === 'Space') {
        if (
          gameStateRef.current === GameState.DEAD ||
          gameStateRef.current === GameState.VICTORY ||
          gameStateRef.current === GameState.KICKED_BY_PRINCESS
        ) {
          restartGame();
          return;
        } else if (gameStateRef.current === GameState.INTRO_CLIMB) {
          introProgressRef.current = 1.0;
        } else if (enemyDefeatedRef.current && currentStageRef.current < 4) {
          advanceToNextStage();
        }
      }

      if (gameStateRef.current === GameState.PLAYING && playerRef.current.alive) {
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          handleStanceToggle();
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          handleBow();
        } else if (e.code === 'KeyZ' || e.code === 'KeyJ') {
          handlePunch();
        } else if (e.code === 'KeyX' || e.code === 'KeyK') {
          handleKick();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleStanceToggle, handleBow, handlePunch, handleKick, restartGame, advanceToNextStage, unlockAudio]);

  // Main Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let lastTime = performance.now();

    const gameLoop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      // 0.05s Hitstop Freeze Engine
      if (hitstopTimerRef.current > 0) {
        hitstopTimerRef.current -= dt;
        draw(ctx);
        animId = requestAnimationFrame(gameLoop);
        return;
      }

      if (hitNoticeTimerRef.current > 0) {
        hitNoticeTimerRef.current--;
        if (hitNoticeTimerRef.current <= 0) {
          setHitstopNotice(null);
        }
      }

      if (transitionTimerRef.current > 0) {
        transitionTimerRef.current--;
        if (transitionTimerRef.current <= 0) {
          setTransitionText(null);
        }
      }

      if (screenShakeRef.current > 0) {
        screenShakeRef.current *= 0.82;
        if (screenShakeRef.current < 0.2) screenShakeRef.current = 0;
      }

      // Intro climb progress
      if (gameStateRef.current === GameState.INTRO_CLIMB) {
        introProgressRef.current += 0.016;
        if (introProgressRef.current >= 1) {
          gameStateRef.current = GameState.PLAYING;
          setGameState(GameState.PLAYING);
          const p = playerRef.current;
          p.x = 90;
          p.state = 'walk';
          setPlayerStateName('walk');
        }
      } else if (gameStateRef.current === GameState.PLAYING) {
        updatePlaying();
      }

      draw(ctx);
      animId = requestAnimationFrame(gameLoop);
    };

    const updatePlaying = () => {
      const p = playerRef.current;
      const e = enemyRef.current;
      const keys = keysRef.current;

      // Player Logic
      if (p.alive) {
        if (p.bowTimer > 0) {
          p.bowTimer--;
          if (p.bowTimer <= 0) {
            p.state = 'walk';
            setPlayerStateName('walk');
          }
        } else if (p.attackTimer > 0) {
          p.attackTimer--;
          if (p.attackTimer === 9) {
            checkAttackHit(p, e);
          }
          if (p.attackTimer <= 0) {
            p.state = 'stance';
            p.attackType = null;
            setPlayerStateName('stance');
          }
        } else if (p.hitTimer > 0) {
          p.hitTimer--;
          if (p.hitTimer <= 0) {
            p.state = 'stance';
            setPlayerStateName('stance');
          }
        } else {
          // Movement
          let moving = false;
          const speed = p.state === 'stance' ? 1.6 : 3.4;

          if (keys['ArrowRight'] || keys['KeyD']) {
            p.x += speed;
            p.dir = 1;
            moving = true;
          } else if (keys['ArrowLeft'] || keys['KeyA']) {
            p.x -= speed;
            p.dir = -1;
            moving = true;
          }
          if (moving) {
            p.walkFrame += p.state === 'stance' ? 0.12 : 0.22;
          }
        }

        // Room 4: Princess Mariko Encounter Logic
        if (currentStageRef.current === 4) {
          const marikoX = 600;
          const distToMariko = Math.abs(marikoX - p.x);

          if (distToMariko < 70) {
            if (p.state === 'stance') {
              // Approached in combat stance: Princess instant-kills!
              p.alive = false;
              p.state = 'dead';
              deathReasonRef.current = 'princess_kicked';
              setDeathReason('princess_kicked');
              gameStateRef.current = GameState.KICKED_BY_PRINCESS;
              setGameState(GameState.KICKED_BY_PRINCESS);
              hitstopTimerRef.current = 0.05;
              screenShakeRef.current = 15;
              sound.playSound('princess_kick');
              setTimeout(() => sound.playSound('death'), 100);
            } else {
              // Polite walk or bow: TRUE VICTORY!
              gameStateRef.current = GameState.VICTORY;
              setGameState(GameState.VICTORY);
              sound.playSound('fanfare');
            }
          }
        }

        // Transition to next room when enemy is down!
        if (currentStageRef.current < 4 && !e.alive) {
          // If player walks past x > 610 or auto-advance countdown finishes
          if (p.x > 610) {
            advanceToNextStage();
          } else if (autoAdvanceTimerRef.current > 0) {
            autoAdvanceTimerRef.current--;
            if (autoAdvanceTimerRef.current <= 0) {
              advanceToNextStage();
            }
          }
        }
      }

      // Enemy AI (Stages 1-3)
      if (e.alive && currentStageRef.current <= 3) {
        const dist = Math.abs(e.x - p.x);

        if (e.bowTimer > 0) {
          e.bowTimer--;
          if (e.bowTimer <= 0) e.state = 'stance';
        } else if (e.attackTimer > 0) {
          e.attackTimer--;
          if (e.attackTimer === 9) {
            checkAttackHit(e, p);
          }
          if (e.attackTimer <= 0) {
            e.state = 'stance';
            e.attackType = null;
          }
        } else if (e.hitTimer > 0) {
          e.hitTimer--;
          if (e.hitTimer <= 0) e.state = 'stance';
        } else {
          const isAkuma = currentStageRef.current === 3;
          const isElite = currentStageRef.current === 2;
          const attackProb = isAkuma ? 0.045 : isElite ? 0.035 : 0.025;
          const approachSpeed = isAkuma ? 1.5 : isElite ? 1.3 : 1.1;

          if (dist > 76) {
            e.x -= approachSpeed;
            e.state = 'stance';
            e.walkFrame += 0.15;
          } else {
            if (Math.random() < attackProb) {
              const doKick = Math.random() < (isAkuma ? 0.6 : 0.4);
              e.state = doKick ? 'kick' : 'punch';
              e.attackType = doKick ? 'kick' : 'punch';
              e.attackTimer = doKick ? 22 : 18;
              sound.playSound('swing');
            }
          }
        }
      }

      // Boundaries
      p.x = Math.max(30, Math.min(710, p.x));
      if (currentStageRef.current <= 3 && e.alive) {
        e.x = Math.max(p.x + 32, Math.min(700, e.x));
      }
    };

    // Render Pipeline
    const draw = (context: CanvasRenderingContext2D) => {
      context.save();

      // Camera Shake
      if (screenShakeRef.current > 0) {
        const shakeX = (Math.random() - 0.5) * screenShakeRef.current;
        const shakeY = (Math.random() - 0.5) * screenShakeRef.current;
        context.translate(shakeX, shakeY);
      }

      // 1. High-contrast Dojo & Japanese Night Scenery
      drawEnvironment(context);

      // 2. Actors with crisp rotoscoping dark outlines
      if (gameStateRef.current === GameState.INTRO_CLIMB) {
        drawCliffIntro(context, introProgressRef.current);
      } else {
        drawFighter(context, playerRef.current);
        if (currentStageRef.current <= 3 && enemyRef.current.alive) {
          drawFighter(context, enemyRef.current);
        } else if (currentStageRef.current === 4) {
          drawPrincessMariko(context, 600, 290, gameStateRef.current === GameState.KICKED_BY_PRINCESS);
        }
      }

      context.restore();

      // 3. Apple II Karateka Triangle HUD
      drawKaratekaHUD(context);

      // 4. Overlays & Stage Prompts
      drawOverlay(context);
    };

    animId = requestAnimationFrame(gameLoop);

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [advanceToNextStage]);

  // High-Contrast Japanese Castle Dojo Environment
  const drawEnvironment = (ctx: CanvasRenderingContext2D) => {
    // 1. Sky: Deep moody midnight Japanese indigo-to-crimson dusk
    // This dark background guarantees that the white karate-gi and warm skin POP vividly!
    const sky = ctx.createLinearGradient(0, 0, 0, 290);
    sky.addColorStop(0, '#090d16');   // Deep night indigo
    sky.addColorStop(0.5, '#1e1b4b'); // Royal night blue
    sky.addColorStop(0.82, '#3b0764');// Dusk plum violet
    sky.addColorStop(1, '#451a03');   // Low horizon amber glow
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 720, 290);

    // Glowing crescent / full moon
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = 'rgba(254, 240, 138, 0.4)';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(520, 95, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Distant Mount Fuji silhouette in deep sapphire
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(330, 290);
    ctx.lineTo(460, 135);
    ctx.lineTo(590, 290);
    ctx.fill();

    // Pristine Fuji Snowcap
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(460, 135);
    ctx.lineTo(432, 178);
    ctx.lineTo(488, 178);
    ctx.fill();

    // Castle Dojo Tatami/Wood Floor (Rich dark polished cedar planks)
    ctx.fillStyle = '#3f1807';
    ctx.fillRect(0, 290, 720, 90);

    // Plank grooves
    ctx.fillStyle = '#1a0802';
    for (let i = 0; i < 720; i += 42) {
      ctx.fillRect(i, 290, 2, 90);
    }
    // Floor edge boundary
    ctx.fillStyle = '#0f0401';
    ctx.fillRect(0, 288, 720, 4);

    // Traditional Dojo architecture (Dark lacquered timber pillars & sliding screens)
    ctx.fillStyle = '#110c0a';
    // Edge pillars
    ctx.fillRect(0, 0, 24, 290);
    ctx.fillRect(696, 0, 24, 290);
    // Roof lintel beams
    ctx.fillRect(0, 0, 720, 26);
    ctx.fillRect(0, 36, 720, 10);

    // Interior lattice columns
    ctx.fillRect(175, 46, 16, 244);
    ctx.fillRect(525, 46, 16, 244);

    // Backlit Japanese Shoji Paper Screens (warm amber grid lines on dark background)
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.5;
    for (let y = 65; y < 270; y += 28) {
      ctx.beginPath();
      ctx.moveTo(195, y);
      ctx.lineTo(505, y);
      ctx.stroke();
    }
    for (let x = 215; x < 505; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 46);
      ctx.lineTo(x, 290);
      ctx.stroke();
    }

    // Gate banner indicator
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(310, 4, 100, 20);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px Courier New';
    ctx.textAlign = 'center';
    const gateLabel =
      currentStageRef.current === 1
        ? 'GATE 1 (門徒)'
        : currentStageRef.current === 2
        ? 'GATE 2 (精銳)'
        : currentStageRef.current === 3
        ? 'GATE 3 (惡魔)'
        : 'CHAMBER (公主)';
    ctx.fillText(gateLabel, 360, 18);
    ctx.textAlign = 'left';
  };

  const drawCliffIntro = (ctx: CanvasRenderingContext2D, progress: number) => {
    const climbY = 365 - progress * 75;
    ctx.save();
    ctx.translate(65, climbY);

    // Head with black hair & headband
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, -36, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24'; // Warm tan skin
    ctx.beginPath();
    ctx.arc(2, -35, 6, 0, Math.PI * 2);
    ctx.fill();

    // Dark contour outline pass
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(0, 0);
    ctx.moveTo(0, -22);
    ctx.lineTo(16, -32);
    ctx.moveTo(0, -22);
    ctx.lineTo(-14, -28);
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 26);
    ctx.moveTo(0, 0);
    ctx.lineTo(-8, 32);
    ctx.stroke();

    // Pure white gi inner stroke
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.restore();

    // Cliff Intro Narrative
    ctx.fillStyle = '#090d16';
    ctx.fillRect(180, 85, 360, 72);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(180, 85, 360, 72);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('主角自千仞絕壁攀援而上...', 360, 112);
    ctx.font = '12px Courier New';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('深入惡魔城寨，即將迎面第一位守衛門徒！', 360, 134);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('[按空白鍵跳過開場]', 360, 172);
    ctx.textAlign = 'left';
  };

  // High-Contrast Rotoscoping Character Renderer with Crisp Dark Outlines
  const drawFighter = (ctx: CanvasRenderingContext2D, f: Fighter) => {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir, 1);

    // Warm, healthy martial arts skin tone
    const skinColor = '#fbbf24'; // Vibrant golden martial arts tan (high contrast)
    const giColor = f.color;
    const outlineColor = '#09090b'; // Crisp black outline around all strokes
    const beltColor = f.beltColor || '#09090b';

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Defeated state
    if (!f.alive) {
      // Outline
      ctx.fillStyle = outlineColor;
      ctx.fillRect(-35, -11, 70, 13);
      // Gi fill
      ctx.fillStyle = giColor;
      ctx.fillRect(-33, -9, 66, 9);
      // Belt
      ctx.fillStyle = beltColor;
      ctx.fillRect(-6, -9, 12, 9);
      // Head
      ctx.fillStyle = outlineColor;
      ctx.beginPath();
      ctx.arc(-37, -5, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.arc(-37, -5, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Helper: double-pass stroke for limbs (dark outline + colored core)
    const drawLimb = (
      p1: [number, number],
      p2: [number, number],
      color: string,
      lineWidth: number = 6
    ) => {
      // Outline pass
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = lineWidth + 3.5;
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.stroke();

      // Color pass
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.stroke();
    };

    // Helper: head with headband and dark hair
    const drawHead = (hx: number, hy: number) => {
      // Black hair base
      ctx.fillStyle = outlineColor;
      ctx.beginPath();
      ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
      ctx.fill();

      // Tan face
      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.arc(hx + 1, hy, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // White/Red headband (Hachimaki)
      ctx.fillStyle = f.isPlayer ? '#ffffff' : '#dc2626';
      ctx.fillRect(hx - 5, hy - 4, 10, 3);

      // Headband trailing ribbons behind head
      ctx.strokeStyle = f.isPlayer ? '#ffffff' : '#dc2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - 5, hy - 3);
      ctx.lineTo(hx - 12, hy - 1);
      ctx.moveTo(hx - 5, hy - 3);
      ctx.lineTo(hx - 10, hy + 3);
      ctx.stroke();
    };

    // 2. Bow (Rei) - 45-degree forward martial arts bow
    if (f.state === 'bow') {
      drawLimb([0, 0], [-4, -25], giColor, 6);
      drawLimb([-4, -25], [16, -42], giColor, 6);
      // Belt
      drawLimb([-2, -26], [4, -30], beltColor, 4);
      // Head
      drawHead(22, -47);
      // Arms pressed against thighs
      drawLimb([10, -36], [5, -15], skinColor, 4.5);
      ctx.restore();
      return;
    }

    // 3. Staggered Hit reaction
    if (f.state === 'hit') {
      drawLimb([-10, 0], [-5, -28], giColor, 6);
      drawLimb([-5, -28], [-20, -52], giColor, 6);
      drawHead(-22, -58);
      drawLimb([-10, -42], [-26, -34], skinColor, 4.5);
      ctx.restore();
      return;
    }

    // 4. Punch (High jab / lunge)
    if (f.state === 'punch') {
      // Legs in wide stance
      drawLimb([-12, 0], [-8, -25], giColor, 6);
      drawLimb([-8, -25], [12, 0], giColor, 6);
      // Torso
      drawLimb([-2, -25], [4, -50], giColor, 6);
      // Belt
      drawLimb([-5, -26], [5, -26], beltColor, 3.5);
      // Thrusting Punch Arm
      drawLimb([4, -44], [34, -44], skinColor, 4.5);
      // Punch fist
      ctx.fillStyle = outlineColor;
      ctx.fillRect(31, -48, 8, 8);
      ctx.fillStyle = skinColor;
      ctx.fillRect(32, -47, 6, 6);
      // Rear guard arm
      drawLimb([0, -44], [-6, -36], skinColor, 4);
      // Head
      drawHead(5, -57);
      ctx.restore();
      return;
    }

    // 5. Kick (Karate snapping kick)
    if (f.state === 'kick') {
      // Standing foot
      drawLimb([-8, 0], [-2, -25], giColor, 6);
      // Kicking leg
      drawLimb([-2, -25], [18, -32], giColor, 6);
      drawLimb([18, -32], [38, -34], skinColor, 5);
      // Foot blade
      ctx.fillStyle = outlineColor;
      ctx.fillRect(35, -38, 8, 8);
      ctx.fillStyle = skinColor;
      ctx.fillRect(36, -37, 6, 6);
      // Torso lean back
      drawLimb([-2, -25], [-14, -48], giColor, 6);
      // Belt
      drawLimb([-6, -26], [2, -26], beltColor, 3.5);
      // Guard arms
      drawLimb([-10, -42], [4, -36], skinColor, 4.5);
      // Head
      drawHead(-16, -55);
      ctx.restore();
      return;
    }

    // 6. Combat Stance (Neko-ashi-dachi Cat Stance)
    if (f.state === 'stance') {
      const bounce = Math.sin(Date.now() * 0.007) * 1.6;
      // Bent legs
      drawLimb([-12, 0], [-6, -23 + bounce], giColor, 6);
      drawLimb([-6, -23 + bounce], [10, 0], giColor, 6);
      // Torso
      drawLimb([0, -23 + bounce], [0, -48 + bounce], giColor, 6);
      // Belt
      drawLimb([-5, -25 + bounce], [5, -25 + bounce], beltColor, 3.5);
      // Guard arms (double pass)
      drawLimb([0, -43 + bounce], [14, -38 + bounce], skinColor, 4.5);
      drawLimb([14, -38 + bounce], [12, -48 + bounce], skinColor, 4);
      drawLimb([0, -43 + bounce], [6, -34 + bounce], skinColor, 4.5);
      drawLimb([6, -34 + bounce], [4, -44 + bounce], skinColor, 4);
      // Head
      drawHead(0, -55 + bounce);
      ctx.restore();
      return;
    }

    // 7. Walk Posture (Upright, swinging arms, 1-HIT LETHAL VULNERABILITY!)
    const legCycle = Math.sin(f.walkFrame) * 12;
    // Walking legs
    drawLimb([legCycle, 0], [0, -26], giColor, 6);
    drawLimb([0, -26], [-legCycle, 0], giColor, 6);
    // Upright torso
    drawLimb([0, -26], [0, -52], giColor, 6);
    // Belt
    drawLimb([-5, -27], [5, -27], beltColor, 3.5);
    // Relaxed swinging arms
    drawLimb([0, -46], [-legCycle * 0.7, -28], skinColor, 4.5);
    // Head
    drawHead(0, -59);

    ctx.restore();
  };

  const drawPrincessMariko = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isKicking: boolean
  ) => {
    ctx.save();
    ctx.translate(x, y);

    if (isKicking) {
      // Mariko delivering her fatal roundhouse kick
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(4, -25);
      ctx.lineTo(-32, -38);
      ctx.stroke();

      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(4, -25);
      ctx.lineTo(-32, -38);
      ctx.stroke();

      // Kimono upper body
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(4, -25);
      ctx.lineTo(14, -48);
      ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(4, -25);
      ctx.lineTo(14, -48);
      ctx.stroke();

      // Red obi
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, -28, 8, 5);

      // Face & hair
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(16, -54, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(14, -52, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Gentle standing pose waiting for rescue
    // Pink silk kimono
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-5, -46);
    ctx.lineTo(5, -46);
    ctx.lineTo(16, 0);
    ctx.fill();

    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-4, -45);
    ctx.lineTo(4, -45);
    ctx.lineTo(14, 0);
    ctx.fill();

    // Red obi
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-6, -26, 12, 6);

    // Dark hair knot
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, -52, 9.5, 0, Math.PI * 2);
    ctx.fill();
    // Delicate face
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(-2, -50, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Golden decorative hairpin
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, -58);
    ctx.lineTo(8, -54);
    ctx.stroke();

    // Bamboo cage bars in background (chamber decor)
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 3;
    ctx.strokeRect(-25, -65, 50, 65);
    ctx.restore();
  };

  const drawKaratekaHUD = (ctx: CanvasRenderingContext2D) => {
    const startY = 354;

    // Player Status (Left)
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px Courier New';
    ctx.fillText('PLAYER (主角)', 30, startY - 14);

    // Apple II Style Triangle Health Points (Red triangles)
    for (let i = 0; i < playerRef.current.maxHp; i++) {
      ctx.fillStyle = i < playerRef.current.hp ? '#ef4444' : '#475569';
      drawTriangle(ctx, 35 + i * 16, startY, true);
    }

    // Posture tag
    ctx.font = '12px Courier New';
    if (playerRef.current.state === 'walk') {
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('[行走姿態 - 挨打即秒殺!]', 30, startY + 16);
    } else if (playerRef.current.state === 'bow') {
      ctx.fillStyle = '#c084fc';
      ctx.fillText('[鞠躬敬禮中 - 挨打即死!]', 30, startY + 16);
    } else {
      ctx.fillStyle = '#22c55e';
      ctx.fillText('[戰鬥防守姿態 - 防備就緒]', 30, startY + 16);
    }

    // Enemy Status (Right)
    if (currentStageRef.current <= 3) {
      const e = enemyRef.current;
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 11px Courier New';
      ctx.textAlign = 'right';
      ctx.fillText(e.name, 690, startY - 14);
      for (let i = 0; i < e.maxHp; i++) {
        ctx.fillStyle = i < e.hp ? '#ef4444' : '#475569';
        drawTriangle(ctx, 680 - i * 16, startY, true);
      }
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = '#ec4899';
      ctx.font = 'bold 11px Courier New';
      ctx.textAlign = 'right';
      ctx.fillText('PRINCESS MARIKO (麻里子公主)', 690, startY - 14);
      ctx.fillStyle = '#f472b6';
      ctx.fillText('牢房深處等待獲救', 690, startY + 16);
      ctx.textAlign = 'left';
    }
  };

  const drawTriangle = (ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean) => {
    ctx.beginPath();
    if (up) {
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x - 6, y + 4);
      ctx.lineTo(x + 6, y + 4);
    } else {
      ctx.moveTo(x, y + 8);
      ctx.lineTo(x - 6, y - 4);
      ctx.lineTo(x + 6, y - 4);
    }
    ctx.closePath();
    ctx.fill();
  };

  const drawOverlay = (ctx: CanvasRenderingContext2D) => {
    // Stage Transition Screen Banner
    if (transitionText) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(0, 110, 720, 90);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 110, 720, 90);

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 20px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText(transitionText, 360, 150);

      ctx.font = '13px Courier New';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('戰勝強敵！主角生命力復原 +3 點', 360, 175);
      ctx.textAlign = 'left';
      return;
    }

    // Enemy Defeated Banner (Clear instruction to advance to next gate!)
    if (
      gameStateRef.current === GameState.PLAYING &&
      enemyDefeatedRef.current &&
      currentStageRef.current < 4
    ) {
      ctx.fillStyle = 'rgba(12, 10, 9, 0.78)';
      ctx.fillRect(140, 70, 440, 52);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect(140, 70, 440, 52);

      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 15px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('【 敵人已倒下！按 → 向右奔馳進入下一道門 】', 360, 92);
      ctx.font = '12px Courier New';
      ctx.fillStyle = '#fcd34d';
      ctx.fillText('或點擊下方 [進入下一關 ▶] 按鈕繼續推進', 360, 110);
      ctx.textAlign = 'left';
    }

    if (gameStateRef.current === GameState.DEAD) {
      ctx.fillStyle = 'rgba(10, 10, 15, 0.86)';
      ctx.fillRect(0, 0, 720, 380);

      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 26px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('【 你 已 陣 亡 】', 360, 140);

      ctx.font = '14px Courier New';
      ctx.fillStyle = '#fca5a5';
      if (deathReasonRef.current === 'unprepared_walk') {
        ctx.fillText('致命破綻：未切換成戰鬥防守姿態，被直接一擊秒殺！', 360, 175);
      } else if (deathReasonRef.current === 'bowing_attacked') {
        ctx.fillText('致命破綻：在鞠躬敬禮期間遭突襲，直接一招斃命！', 360, 175);
      } else {
        ctx.fillText('氣力耗盡，倒臥於道場木階之上。', 360, 175);
      }

      ctx.font = '13px Courier New';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('記得：按 [ ↓ 方向鍵 ] 切換架式防禦，嚴格遵守武道家規矩！', 360, 205);

      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 15px Courier New';
      ctx.fillText('點擊下方按鈕 或 按 [ 空白鍵 (Space) ] 重新挑戰', 360, 245);
      ctx.textAlign = 'left';
    } else if (gameStateRef.current === GameState.KICKED_BY_PRINCESS) {
      ctx.fillStyle = 'rgba(20, 10, 15, 0.9)';
      ctx.fillRect(0, 0, 720, 380);

      ctx.fillStyle = '#ec4899';
      ctx.font = 'bold 24px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('【 傳奇彩蛋：麻里子公主的一擊必殺！】', 360, 130);

      ctx.font = '14px Courier New';
      ctx.fillStyle = '#fed7aa';
      ctx.fillText('你竟擺著「戰鬥姿態」氣勢洶洶衝向公主！', 360, 168);
      ctx.fillText('公主誤以為惡黨來襲，施展無影迴旋踢將你一腳踹飛秒殺！', 360, 194);

      ctx.font = '13px Courier New';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('救公主前請切換為 [行走姿態] 或 [鞠躬敬禮]，以示君子之風！', 360, 226);

      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 15px Courier New';
      ctx.fillText('點擊下方按鈕 或 按 [ 空白鍵 (Space) ] 重新挑戰', 360, 260);
      ctx.textAlign = 'left';
    } else if (gameStateRef.current === GameState.VICTORY) {
      ctx.fillStyle = 'rgba(10, 15, 25, 0.88)';
      ctx.fillRect(0, 0, 720, 380);

      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 26px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('【 恭喜成功拯救麻里子公主！ 】', 360, 140);

      ctx.font = '15px Courier New';
      ctx.fillStyle = '#ec4899';
      ctx.fillText('你收起戰鬥架式，以禮相待，贏得公主芳心。', 360, 180);

      ctx.font = '13px Courier New';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('Jordan Mechner 1984 精神完美傳承，凱旋而歸！', 360, 210);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 15px Courier New';
      ctx.fillText('點擊下方按鈕 或 按 [ 空白鍵 (Space) ] 再玩一次', 360, 250);
      ctx.textAlign = 'left';
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-5xl mx-auto px-2 sm:px-4 py-4">
      {/* Audio Unlock Notification Banner */}
      {!soundUnlocked && (
        <div
          onClick={unlockAudio}
          className="w-full max-w-[760px] mb-2 p-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/60 rounded-md cursor-pointer flex items-center justify-between text-xs text-amber-200 transition-colors animate-pulse"
        >
          <div className="flex items-center space-x-2">
            <Volume2 className="w-4 h-4 text-amber-400" />
            <span>【瀏覽器音效就緒】點擊此處 或 任意操作即可解鎖 1984 復古合成音效</span>
          </div>
          <span className="bg-amber-600/80 text-white font-bold px-2 py-0.5 rounded text-[11px]">
            啟用聲音
          </span>
        </div>
      )}

      {/* Top Header */}
      <div className="w-full flex items-center justify-between mb-3 px-2">
        <div className="flex items-center space-x-3">
          <div className="bg-amber-600/20 text-amber-500 border border-amber-500/40 p-1.5 rounded">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-widest text-amber-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] font-cinzel">
              KARATEKA (1984)
            </h1>
            <p className="text-xs text-stone-400 font-retro">
              佐敦·麥格納 (Jordan Mechner) 傳世名作 · 單一 HTML5 重製版
            </p>
          </div>
        </div>

        {/* Action Controls Toolbar */}
        <div className="flex items-center space-x-2">
          <button
            id="toggle-sound-btn"
            onClick={() => {
              unlockAudio();
              const next = !soundEnabled;
              setSoundEnabled(next);
              sound.enabled = next;
            }}
            className={`p-2 rounded border transition-colors ${
              soundEnabled
                ? 'bg-stone-800 border-amber-600/40 text-amber-400 hover:bg-stone-700'
                : 'bg-stone-900 border-stone-700 text-stone-500 hover:bg-stone-800'
            }`}
            title={soundEnabled ? '音效已開啟' : '靜音中'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            id="toggle-crt-btn"
            onClick={() => setCrtEnabled(!crtEnabled)}
            className={`p-2 rounded border transition-colors ${
              crtEnabled
                ? 'bg-amber-950/40 border-amber-500/50 text-amber-300'
                : 'bg-stone-900 border-stone-700 text-stone-500'
            }`}
            title="切換 1984 復古 CRT 掃描線濾鏡"
          >
            <Tv className="w-4 h-4" />
          </button>

          <button
            id="restart-game-btn"
            onClick={restartGame}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-red-900/30 hover:bg-red-900/50 border border-red-700/50 text-red-300 rounded text-xs font-retro transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重新開局</span>
          </button>

          <button
            id="toggle-guide-btn"
            onClick={() => setShowGuide(!showGuide)}
            className="p-2 bg-stone-800 border border-stone-700 hover:bg-stone-700 text-stone-300 rounded transition-colors"
            title="查看操作指南"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Screen Frame Container */}
      <div
        ref={containerRef}
        id="game-container"
        onClick={unlockAudio}
        className="relative w-full max-w-[760px] aspect-[720/380] bg-black rounded-lg overflow-hidden border-4 border-[#3e2723] shadow-[0_0_35px_rgba(0,0,0,0.9),0_0_15px_rgba(245,158,11,0.2)] select-none cursor-crosshair"
      >
        <canvas
          ref={canvasRef}
          width={720}
          height={380}
          className="w-full h-full block object-contain"
        />

        {/* Hitstop Freeze Badge Banner */}
        {hitstopNotice && (
          <div className="absolute top-8 left-1/2 -translate-x-1/2 px-3 py-1 bg-red-600/90 text-white border border-red-300 shadow-lg rounded text-xs font-bold tracking-wider animate-pulse font-retro z-20">
            {hitstopNotice}
          </div>
        )}

        {/* CRT Scanline & Phosphor Vignette Effect */}
        {crtEnabled && (
          <div className="absolute inset-0 crt-scanlines crt-vignette pointer-events-none z-10" />
        )}
      </div>

      {/* Real-time Status Badge Strip with Advance Stage Button */}
      <div className="w-full max-w-[760px] flex flex-wrap items-center justify-between gap-2 mt-2.5 px-3 py-2 bg-stone-900/90 border border-stone-800 rounded-md text-xs font-retro">
        <div className="flex items-center space-x-2">
          <span className="text-stone-400">當前狀態:</span>
          {playerStateName === 'walk' ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-600/50">
              <ShieldAlert className="w-3 h-3 mr-1 text-amber-400" />
              行走姿態 (挨打即秒殺！)
            </span>
          ) : playerStateName === 'bow' ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-purple-950/80 text-purple-300 border border-purple-600/50">
              敬禮中 (挨打即死！)
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-600/50">
              戰鬥防禦姿態 (可拳踢格鬥)
            </span>
          )}
        </div>

        {/* If enemy is defeated, provide instant NEXT STAGE button */}
        {enemyDefeated && currentStage < 4 && (
          <button
            onClick={advanceToNextStage}
            className="flex items-center space-x-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded shadow-lg animate-bounce transition-all"
          >
            <span>進入下一關 GATE {currentStage + 1}</span>
            <ArrowRightCircle className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center space-x-3 text-stone-300">
          <span>
            關卡:{' '}
            <b className="text-amber-400">
              {currentStage === 1
                ? 'GATE 1 (衛兵)'
                : currentStage === 2
                ? 'GATE 2 (精銳)'
                : currentStage === 3
                ? 'GATE 3 (惡魔)'
                : 'CHAMBER (公主)'}
            </b>
          </span>
          <span className="text-stone-500">|</span>
          <span>
            生命值:{' '}
            <b className="text-red-400">
              {playerHp}/{playerMaxHp}
            </b>
          </span>
        </div>
      </div>

      {/* Virtual Touch Arcade Controls (for touch devices or clicking) */}
      <div className="w-full max-w-[760px] grid grid-cols-2 gap-3 mt-3">
        {/* Movement & Posture D-Pad */}
        <div className="bg-stone-900/80 border border-stone-800 p-2.5 rounded-lg flex flex-col items-center">
          <span className="text-[11px] text-stone-400 font-retro mb-2 tracking-wider">
            身法步態 (D-PAD)
          </span>
          <div className="grid grid-cols-3 gap-1.5 w-full max-w-[220px]">
            <div />
            <button
              id="btn-bow"
              onClick={handleBow}
              className="h-10 bg-purple-950/60 hover:bg-purple-900/80 active:scale-95 border border-purple-600/50 text-purple-200 rounded flex flex-col items-center justify-center text-xs font-bold transition-all shadow"
            >
              <span>↑ 敬禮</span>
              <span className="text-[9px] text-purple-300 font-normal">BOW</span>
            </button>
            <div />

            <button
              id="btn-left"
              onPointerDown={() => {
                unlockAudio();
                keysRef.current['ArrowLeft'] = true;
              }}
              onPointerUp={() => {
                keysRef.current['ArrowLeft'] = false;
              }}
              onPointerLeave={() => {
                keysRef.current['ArrowLeft'] = false;
              }}
              className="h-10 bg-stone-800 hover:bg-stone-700 active:scale-95 border border-stone-600 text-stone-200 rounded flex flex-col items-center justify-center text-xs font-bold transition-all shadow"
            >
              <span>← 後退</span>
            </button>

            <button
              id="btn-stance"
              onClick={handleStanceToggle}
              className="h-10 bg-amber-950/70 hover:bg-amber-900 active:scale-95 border border-amber-500/70 text-amber-300 rounded flex flex-col items-center justify-center text-xs font-bold transition-all shadow"
            >
              <span>↓ 切換姿態</span>
              <span className="text-[9px] text-amber-200 font-normal">STANCE</span>
            </button>

            <button
              id="btn-right"
              onPointerDown={() => {
                unlockAudio();
                keysRef.current['ArrowRight'] = true;
              }}
              onPointerUp={() => {
                keysRef.current['ArrowRight'] = false;
              }}
              onPointerLeave={() => {
                keysRef.current['ArrowRight'] = false;
              }}
              className="h-10 bg-stone-800 hover:bg-stone-700 active:scale-95 border border-stone-600 text-stone-200 rounded flex flex-col items-center justify-center text-xs font-bold transition-all shadow"
            >
              <span>→ 前進</span>
            </button>
          </div>
        </div>

        {/* Action Combat Buttons */}
        <div className="bg-stone-900/80 border border-stone-800 p-2.5 rounded-lg flex flex-col items-center justify-between">
          <span className="text-[11px] text-stone-400 font-retro mb-2 tracking-wider">
            武道攻防 (ACTIONS)
          </span>
          <div className="flex items-center justify-center space-x-3 w-full my-auto">
            <button
              id="btn-punch"
              onClick={handlePunch}
              className="flex-1 h-14 bg-red-950/60 hover:bg-red-900/80 active:scale-95 border border-red-600/70 text-red-200 rounded-lg flex flex-col items-center justify-center text-sm font-bold transition-all shadow"
            >
              <span>出拳 PUNCH</span>
              <span className="text-[10px] text-stone-400 font-normal">[Z 鍵 / J 鍵]</span>
            </button>

            <button
              id="btn-kick"
              onClick={handleKick}
              className="flex-1 h-14 bg-blue-950/60 hover:bg-blue-900/80 active:scale-95 border border-blue-600/70 text-blue-200 rounded-lg flex flex-col items-center justify-center text-sm font-bold transition-all shadow"
            >
              <span>踢擊 KICK</span>
              <span className="text-[10px] text-stone-400 font-normal">[X 鍵 / K 鍵]</span>
            </button>
          </div>
        </div>
      </div>

      {/* Rules & Instructions Panel */}
      <div className="w-full max-w-[760px] mt-3 bg-[#181513] border border-stone-800 rounded-lg p-3 text-xs leading-relaxed text-stone-400">
        <div className="flex items-center justify-between border-b border-stone-800 pb-2 mb-2">
          <div className="flex items-center space-x-2 text-amber-400 font-bold font-retro text-sm">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>【JORDAN MECHNER 1984 空手道核心硬派規則】</span>
          </div>
          <span className="text-[11px] text-stone-500">HITSTOP 0.05s VERIFIED</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-stone-300">
          <div>
            <b className="text-amber-400">• ← / → 方向鍵 (A/D)</b>：左右移動（擊倒敵人後按 → 前進穿過右側大門進入下一關）。<br />
            <b className="text-amber-400">• ↓ 方向鍵 (S)</b>：
            <span className="bg-red-900/80 text-white px-1.5 py-0.5 rounded font-bold text-[11px] ml-1">
              核心重要
            </span>{' '}
            切換「正常行走姿態」與「戰鬥防禦姿態」。<br />
            <b className="text-amber-400">• ↑ 方向鍵 (W)</b>：鞠躬敬禮（以示武道家修養）。
          </div>
          <div>
            <b className="text-amber-400">• Z 鍵 / J 鍵</b>：直拳（Punch） |{' '}
            <b className="text-amber-400">X 鍵 / K 鍵</b>：踢擊（Kick）<br />
            <span className="text-red-400 font-bold">
              ※ 致命一擊秒殺規則：
            </span>{' '}
            未切換至戰鬥姿態（行走姿態）或在敬禮時挨打，會被<b>一擊秒殺 (Damage 999)</b>！<br />
            <span className="text-pink-400 font-bold">
              ※ 傳奇彩蛋：
            </span>{' '}
            抵達牢房時若以戰鬥姿態靠近公主，公主會以為是壞人把你<b>一腳踹死秒殺</b>！請務必以行走姿態或敬禮靠近！
          </div>
        </div>
      </div>
    </div>
  );
};
