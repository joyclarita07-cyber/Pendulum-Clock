(() => {
  "use strict";

  const WIDTH = 960;
  const HEIGHT = 540;
  const ROUND_DURATION = 90;
  const MECHANISM_SCORE = 100;
  const COLLISION_SCORE_PENALTY = 50;
  const MAX_PENDULUM_ANGLE = 0.85;
  const PHASE_STEP = 0.1;
  const MAX_PHASE_ADJUSTMENT = Math.PI;
  const GRAVITY = 980;
  const PHYSICS_STEP = 1 / 120;
  const MIN_SWING_SPEED = 0.5;
  const MAX_SWING_SPEED = 2;
  const SWING_SPEED_STEP = 0.1;
  const MAX_ANGULAR_VELOCITY = 1.8;
  const SYNC_ANGLE_TOLERANCE = 0.12;
  const SYNC_VELOCITY_TOLERANCE = 0.2;
  const MIN_SYNC_VELOCITY = 0.06;
  const SYNC_HOLD_DURATION = 0.25;
  const SYNC_WINDOW_DURATION = 0.8;
  const PERFECT_TIMING_TOLERANCE = 0.12;
  const GOOD_TIMING_TOLERANCE = 0.34;
  const LEVEL_TWO_TARGET_TOLERANCE = 0.11;
  const LEVEL_TWO_SYNC_HOLD_DURATION = 0.04;
  const LEVEL_TWO_SYNC_WINDOW_DURATION = 0.65;
  const LEVEL_TWO_PERFECT_TIMING_TOLERANCE = 0.08;
  const LEVEL_TWO_GOOD_TIMING_TOLERANCE = 0.22;
  const LEVEL_THREE_TARGET_TOLERANCE = 0.14;
  const LEVEL_THREE_SYNC_HOLD_DURATION = 0.06;
  const LEVEL_THREE_SYNC_WINDOW_DURATION = 0.6;
  const LEVEL_THREE_PERFECT_TIMING_TOLERANCE = 0.07;
  const LEVEL_THREE_GOOD_TIMING_TOLERANCE = 0.2;
  const LEVEL_FOUR_TARGET_TOLERANCE = 0.12;
  const LEVEL_FOUR_SYNC_HOLD_DURATION = 0.08;
  const LEVEL_FOUR_SYNC_WINDOW_DURATION = 0.55;
  const LEVEL_FOUR_PERFECT_TIMING_TOLERANCE = 0.06;
  const LEVEL_FOUR_GOOD_TIMING_TOLERANCE = 0.18;
  const LEVEL_FIVE_TARGET_TOLERANCE = 0.1;
  const LEVEL_FIVE_SYNC_HOLD_DURATION = 0.04;
  const LEVEL_FIVE_SYNC_WINDOW_DURATION = 0.38;
  const LEVEL_FIVE_PERFECT_TIMING_TOLERANCE = 0.045;
  const LEVEL_FIVE_GOOD_TIMING_TOLERANCE = 0.12;
  const TIMING_INPUT_COOLDOWN = 0.35;
  const GOOD_SYNC_SCORE = 300;
  const PERFECT_TIMING_BONUS = 200;
  const PERFECT_SYNC_SCORE = GOOD_SYNC_SCORE + PERFECT_TIMING_BONUS;
  const canvas = document.getElementById("game-canvas");
  let context = canvas.getContext("2d");
  const hud = {
    level: document.getElementById("level-value"),
    levelProgress: document.getElementById("level-progress"),
    score: document.getElementById("score-value"),
    finalResults: document.getElementById("final-results"),
    finalScore: document.getElementById("final-score"),
    finalAccuracy: document.getElementById("final-accuracy"),
    finalAccuracyBonus: document.getElementById("final-accuracy-bonus"),
    finalTimingRecord: document.getElementById("final-timing-record"),
    finalActivations: document.getElementById("final-activations"),
    finalCollisions: document.getElementById("final-collisions"),
    timer: document.getElementById("timer-value"),
    timerStat: document.getElementById("timer-stat"),
    progress: document.getElementById("mechanism-progress"),
    progressText: document.getElementById("mechanism-progress-text"),
    syncProgress: document.getElementById("sync-progress"),
    syncStatus: document.getElementById("sync-status"),
    timingAccuracy: document.getElementById("timing-accuracy"),
    timingRecord: document.getElementById("timing-record"),
    syncStat: document.querySelector(".sync-stat"),
    status: document.getElementById("game-status"),
    restartButton: document.getElementById("restart-button"),
    nextLevelButton: document.getElementById("next-level-button"),
    soundToggle: document.getElementById("sound-toggle"),
    soundVolume: document.getElementById("sound-volume"),
    soundVolumeValue: document.getElementById("sound-volume-value"),
    soundStatus: document.getElementById("sound-status"),
    controls: document.getElementById("controls"),
  };

  if (!context) {
    throw new Error("Unable to initialize the game canvas.");
  }

  const game = {
    scene: "clockwork-sanctum",
    level: 1,
    elapsedSeconds: 0,
    isPaused: false,
    lastFrameTime: 0,
    gearAwake: false,
    relayEngaged: false,
    bridgeExtended: false,
    bridgeProgress: 0,
    leverAngle: 0.5,
    hoveredObject: null,
    score: 0,
    levelScore: 0,
    levelAccuracyBonus: 0,
    totalAccuracyBonus: 0,
    totalTimingAttempts: 0,
    totalTimingHits: 0,
    totalTimingMisses: 0,
    levelHazardCollisions: 0,
    totalHazardCollisions: 0,
    totalSuccessfulActivations: 0,
    timeRemaining: ROUND_DURATION,
    activatedMechanisms: new Set(),
    completedLevels: new Set(),
    isComplete: false,
    isGameOver: false,
    gameOverReason: null,
    victoryStartedAt: null,
    selectedPendulumIndex: 0,
    phaseAdjustments: [0, 0, 0],
    swingSpeedMultiplier: 1,
    inputFeedback: "Level 1: align the pair, then press Enter when HIT NOW appears",
    syncHoldSeconds: 0,
    syncMatched: false,
    syncWindowOpen: false,
    syncWindowStartedAt: 0,
    syncRequiresRearm: false,
    lastSyncWindowAt: null,
    averageSyncInterval: null,
    timingAttempts: 0,
    timingHits: 0,
    timingMisses: 0,
    lastTimingInputAt: null,
    syncWindowAlignmentError: 0,
    advancedMechanismUnlocked: false,
    syncStage: 0,
    rotatingPlatformsPowered: false,
    barrierCircuitPowered: false,
    finalCoreActivated: false,
    alignmentTelemetry: {
      aligned: false,
      maxAngleDifference: 0,
      maxVelocityDifference: 0,
    },
    collisionGeometry: {
      platforms: [],
      mechanisms: [],
      hazards: [],
      pendulums: [],
    },
    collisionContacts: new Set(),
    visualEffects: [],
  };

  const sound = {
    context: null,
    output: null,
    enabled: false,
    volume: Number(hud.soundVolume.value),
    musicInterval: null,
    lastSwingCueAt: new Map(),
  };
  const musicNotes = [220, 261.63, 329.63, 293.66, 196, 246.94, 293.66, 261.63];

  function updateSoundControls() {
    hud.soundToggle.textContent = sound.enabled ? "Sound: On" : "Sound: Off";
    hud.soundToggle.setAttribute("aria-pressed", String(sound.enabled));
    hud.soundStatus.textContent = sound.enabled ? "Sound is on" : "Sound is off";
  }

  function playTone(frequency, duration, volume, waveform, delay = 0) {
    if (!sound.enabled || !sound.context || !sound.output) return;

    const startTime = sound.context.currentTime + delay;
    const oscillator = sound.context.createOscillator();
    const envelope = sound.context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), startTime + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(sound.output);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);
  }

  function playSwingSound(pendulumIndex) {
    const lastCueAt = sound.lastSwingCueAt.get(pendulumIndex);
    if (lastCueAt !== undefined && game.elapsedSeconds - lastCueAt < 0.2) return;
    sound.lastSwingCueAt.set(pendulumIndex, game.elapsedSeconds);
    playTone(190 + pendulumIndex * 35, 0.065, 0.035, "sine");
  }

  function playSynchronizationSound() {
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      playTone(frequency, 0.3, 0.045, "sine", index * 0.09);
    });
  }

  function playActivationSound() {
    playTone(440, 0.12, 0.05, "triangle");
    playTone(659.25, 0.22, 0.04, "sine", 0.08);
  }

  function playCollisionSound(isHazardCollision) {
    playTone(isHazardCollision ? 110 : 165, 0.16, 0.055, "triangle");
  }

  function playVictorySound() {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      playTone(frequency, 0.55, 0.05, "sine", index * 0.14);
    });
  }

  function startBackgroundMusic() {
    if (!sound.enabled || sound.musicInterval !== null) return;
    let noteIndex = 0;
    const playNextNote = () => {
      if (!sound.enabled || game.isPaused || game.isComplete || game.isGameOver) return;
      const frequency = musicNotes[noteIndex % musicNotes.length];
      playTone(frequency, 0.62, 0.016, "sine");
      if (noteIndex % 4 === 0) {
        playTone(frequency / 2, 1.1, 0.009, "triangle");
      }
      noteIndex += 1;
    };
    playNextNote();
    sound.musicInterval = window.setInterval(playNextNote, 720);
  }

  function stopBackgroundMusic() {
    if (sound.musicInterval === null) return;
    window.clearInterval(sound.musicInterval);
    sound.musicInterval = null;
  }

  function toggleSound() {
    if (sound.enabled) {
      sound.enabled = false;
      stopBackgroundMusic();
      if (sound.output) {
        sound.output.gain.setTargetAtTime(0, sound.context.currentTime, 0.02);
      }
      updateSoundControls();
      return;
    }

    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      hud.soundStatus.textContent = "Audio is not supported in this browser";
      hud.soundToggle.disabled = true;
      hud.soundVolume.disabled = true;
      return;
    }

    try {
      if (!sound.context) {
        sound.context = new AudioContextConstructor();
        sound.output = sound.context.createGain();
        sound.output.gain.setValueAtTime(0, sound.context.currentTime);
        sound.output.connect(sound.context.destination);
      }
    } catch (error) {
      hud.soundStatus.textContent = "Audio could not be initialized";
      console.error("Unable to initialize game audio.", error);
      return;
    }

    sound.context.resume().then(() => {
      sound.enabled = true;
      sound.output.gain.setTargetAtTime(sound.volume, sound.context.currentTime, 0.03);
      updateSoundControls();
      startBackgroundMusic();
    }).catch((error) => {
      sound.enabled = false;
      hud.soundStatus.textContent = "Audio could not be started";
      console.error("Unable to start game audio.", error);
    });
  }

  hud.soundToggle.addEventListener("click", toggleSound);
  hud.soundVolumeValue.textContent = `${Math.round(sound.volume * 100)}%`;
  hud.soundVolume.addEventListener("input", () => {
    sound.volume = Number(hud.soundVolume.value);
    hud.soundVolumeValue.textContent = `${Math.round(sound.volume * 100)}%`;
    if (sound.enabled && sound.output) {
      sound.output.gain.setTargetAtTime(sound.volume, sound.context.currentTime, 0.03);
    }
  });

  function createPendulumSprite(
    id,
    pivot,
    color,
    armLength,
    initialAngle,
    initialAngularVelocity,
  ) {
    const armWidth = 4;
    const bobRadius = 18;
    const pivotRadius = 9;
    const horizontalReach = armLength * Math.sin(MAX_PENDULUM_ANGLE) + bobRadius;

    return {
      id,
      pivot,
      armLength,
      armWidth,
      bobRadius,
      pivotRadius,
      initialAngle,
      initialAngularVelocity,
      angle: initialAngle,
      previousAngle: initialAngle,
      angularVelocity: initialAngularVelocity,
      damping: 0.02,
      motionRate: 1,
      color,
      dimensions: {
        width: Math.ceil(horizontalReach * 2),
        height: armLength + bobRadius + pivotRadius,
      },
      collision: {
        armRadius: armWidth / 2,
        bobRadius,
      },
    };
  }

  const pendulumSprites = [
    createPendulumSprite("pendulum-left", { x: 280, y: 198 }, "#67a99a", 176, -0.28, -0.1),
    createPendulumSprite("pendulum-center", { x: 480, y: 198 }, "#d28c48", 176, -0.28, -0.1),
    createPendulumSprite("pendulum-right", { x: 660, y: 198 }, "#7c9ed0", 176, -0.28, -0.1),
  ];

  const pendulumLevelConfigs = {
    1: [
      { armLength: 176, angle: -0.28, angularVelocity: -0.1, motionRate: 1 },
      { armLength: 176, angle: -0.28, angularVelocity: -0.1, motionRate: 1 },
    ],
    2: [
      { armLength: 176, angle: -0.62, angularVelocity: 0.04, motionRate: 0.82 },
      { armLength: 185, angle: 0.62, angularVelocity: -0.04, motionRate: 1.28 },
    ],
    3: [
      { armLength: 170, angle: -0.48, angularVelocity: -0.1, motionRate: 0.86 },
      { armLength: 185, angle: -0.42, angularVelocity: -0.08, motionRate: 1 },
      { armLength: 198, angle: -0.36, angularVelocity: -0.06, motionRate: 1.14 },
    ],
    4: [
      { armLength: 170, angle: -0.5, angularVelocity: -0.1, motionRate: 0.82 },
      { armLength: 185, angle: -0.42, angularVelocity: -0.08, motionRate: 1 },
      { armLength: 198, angle: -0.34, angularVelocity: -0.06, motionRate: 1.18 },
    ],
    5: [
      { armLength: 166, angle: -0.48, angularVelocity: -0.1, motionRate: 0.78 },
      { armLength: 186, angle: -0.4, angularVelocity: -0.08, motionRate: 1 },
      { armLength: 204, angle: -0.32, angularVelocity: -0.06, motionRate: 1.22 },
    ],
  };

  const levelTwoTargets = [
    { id: "rune-left", pendulumIndex: 0, angle: 0, direction: 1, label: "A" },
    { id: "rune-center", pendulumIndex: 1, angle: 0, direction: -1, label: "B" },
  ];

  const movingHazards = [{
    id: "sweeper",
    level: 2,
    x: 680,
    y: 346,
    baseX: 680,
    baseY: 346,
    travel: 25,
    speed: 1.35,
    radius: 14,
    collision: { type: "circle", x: 480, y: 332, radius: 14 },
  }, {
    id: "sweeper-left",
    level: 3,
    x: 170,
    y: 310,
    baseX: 170,
    baseY: 310,
    travel: 18,
    speed: 1.45,
    radius: 12,
    collision: { type: "circle", x: 170, y: 310, radius: 12 },
  }, {
    id: "sweeper-right",
    level: 3,
    x: 800,
    y: 325,
    baseX: 800,
    baseY: 325,
    travel: 18,
    speed: 1.1,
    radius: 12,
    collision: { type: "circle", x: 800, y: 325, radius: 12 },
  }, {
    id: "shifting-orb-left",
    level: 4,
    x: 390,
    y: 250,
    baseX: 390,
    baseY: 250,
    travel: 58,
    verticalTravel: 22,
    speed: 0.9,
    radius: 12,
    collision: { type: "circle", x: 390, y: 250, radius: 12 },
  }, {
    id: "shifting-orb-right",
    level: 4,
    x: 570,
    y: 250,
    baseX: 570,
    baseY: 250,
    travel: 58,
    verticalTravel: 22,
    speed: 1.08,
    radius: 12,
    collision: { type: "circle", x: 570, y: 250, radius: 12 },
  }, {
    id: "final-orb-left",
    level: 5,
    x: 165,
    y: 315,
    baseX: 165,
    baseY: 315,
    travel: 20,
    verticalTravel: 12,
    speed: 1.35,
    phase: 0,
    radius: 14,
    collision: { type: "circle", x: 370, y: 300, radius: 14 },
  }, {
    id: "final-orb-right",
    level: 5,
    x: 810,
    y: 315,
    baseX: 810,
    baseY: 315,
    travel: 18,
    verticalTravel: 12,
    speed: 1.1,
    phase: Math.PI,
    radius: 14,
    collision: { type: "circle", x: 590, y: 300, radius: 14 },
  }];

  const levelThreeTargets = [
    { id: "rune-left", pendulumIndex: 0, angle: 0, direction: 1, label: "A" },
    { id: "rune-center", pendulumIndex: 1, angle: 0, direction: 1, label: "B" },
    { id: "rune-right", pendulumIndex: 2, angle: 0, direction: 1, label: "C" },
  ];

  const levelFourTargets = [
    { id: "rune-left", pendulumIndex: 0, angle: 0, direction: 1, label: "A" },
    { id: "rune-center", pendulumIndex: 1, angle: 0, direction: 1, label: "B" },
    { id: "rune-right", pendulumIndex: 2, angle: 0, direction: 1, label: "C" },
  ];

  const levelFourStages = [
    { label: "A+B", targetIndices: [0, 1] },
    { label: "B+C", targetIndices: [1, 2] },
    { label: "A+B+C", targetIndices: [0, 1, 2] },
  ];

  const levelFiveTargets = [
    { id: "final-rune-left", pendulumIndex: 0, angle: 0, direction: 1, label: "A" },
    { id: "final-rune-center", pendulumIndex: 1, angle: 0, direction: 1, label: "B" },
    { id: "final-rune-right", pendulumIndex: 2, angle: 0, direction: 1, label: "C" },
  ];

  const levelFiveStages = [
    { label: "A+C", targetIndices: [0, 2] },
    { label: "A+B", targetIndices: [0, 1] },
    { label: "B+C", targetIndices: [1, 2] },
    { label: "A+B+C", targetIndices: [0, 1, 2] },
  ];

  const rotatingPlatforms = [
    { id: "rotating-platform-left", x: 410, y: 420, length: 100, width: 12, speed: 0.8, angle: 0 },
    { id: "rotating-platform-right", x: 550, y: 420, length: 100, width: 12, speed: -0.68, angle: 0 },
  ];

  const timedBarriers = [
    { id: "timed-barrier-left", x: 390, y: 230, width: 12, height: 100, period: 3.4, openDuration: 1.25, phase: 0, isOpen: false },
    { id: "timed-barrier-right", x: 570, y: 230, width: 12, height: 100, period: 3.4, openDuration: 1.25, phase: 1.7, isOpen: false },
  ];

  const gearSprite = {
    id: "gear",
    x: 480,
    y: 416,
    width: 68,
    height: 68,
    radius: 27,
    collision: { type: "circle", x: 480, y: 416, radius: 34 },
  };

  const leverSprite = {
    id: "lever",
    x: 832,
    y: 376,
    width: 56,
    height: 56,
    collision: { type: "circle", x: 832, y: 376, radius: 28 },
  };

  const relaySprite = {
    id: "relay",
    x: 890,
    y: 376,
    width: 42,
    height: 42,
    radius: 18,
    collision: { type: "circle", x: 890, y: 376, radius: 25 },
  };

  const finalCoreSprite = {
    id: "final-core",
    x: 832,
    y: 376,
    width: 52,
    height: 52,
    radius: 21,
    collision: { type: "circle", x: 832, y: 376, radius: 28 },
  };

  const mechanismSprites = [gearSprite, relaySprite, leverSprite, finalCoreSprite];

  const obstacleSprites = [
    { id: "left-platform", x: 72, y: 432, width: 210, height: 34 },
    { id: "center-platform", x: 348, y: 454, width: 264, height: 34 },
    { id: "right-platform", x: 684, y: 432, width: 204, height: 34 },
  ].map((sprite) => ({
    ...sprite,
    collision: {
      type: "rect",
      x: sprite.x,
      y: sprite.y,
      width: sprite.width,
      height: sprite.height,
    },
  }));

  const bridgeSprite = {
    id: "bridge",
    x: 574,
    y: 432,
    width: 112,
    height: 34,
    collision: { type: "rect", x: 574, y: 432, width: 112, height: 34 },
  };

  let physicsAccumulator = 0;
  let staticBackgroundCanvas = null;
  let staticBackgroundLevel = null;

  function getActivePendulums() {
    return pendulumSprites.slice(0, game.level >= 3 ? 3 : 2);
  }

  function getLevelTargets() {
    if (game.level === 4) {
      const stage = levelFourStages[Math.min(game.syncStage, levelFourStages.length - 1)];
      return stage.targetIndices.map((index) => levelFourTargets[index]);
    }
    if (game.level === 5) {
      const stage = levelFiveStages[Math.min(game.syncStage, levelFiveStages.length - 1)];
      return stage.targetIndices.map((index) => levelFiveTargets[index]);
    }
    return game.level === 3 ? levelThreeTargets : levelTwoTargets;
  }

  function getCurrentLevelStages() {
    return game.level === 5 ? levelFiveStages : levelFourStages;
  }

  function getCurrentStageLabel() {
    if (game.level >= 4) {
      return getCurrentLevelStages()[getCurrentStageNumber() - 1].label;
    }
    return "";
  }

  function getCurrentStageNumber() {
    return Math.min(game.syncStage + 1, getCurrentLevelStages().length);
  }

  function getTargetTolerance() {
    if (game.level === 5) return LEVEL_FIVE_TARGET_TOLERANCE;
    if (game.level === 4) return LEVEL_FOUR_TARGET_TOLERANCE;
    return game.level === 3 ? LEVEL_THREE_TARGET_TOLERANCE : LEVEL_TWO_TARGET_TOLERANCE;
  }

  function getMechanismCount() {
    if (game.level === 5) return 6;
    if (game.level === 4) return 5;
    return game.level === 3 ? 3 : 2;
  }

  function getTunedPendulumCount() {
    return game.phaseAdjustments
      .slice(0, getActivePendulums().length)
      .filter((phase) => phase !== 0)
      .length;
  }

  function areAllPendulumsTuned() {
    return getTunedPendulumCount() === getActivePendulums().length;
  }

  function configureLevel(level) {
    getActivePendulums().forEach((sprite, index) => {
      const config = pendulumLevelConfigs[level][index];
      sprite.armLength = config.armLength;
      sprite.initialAngle = config.angle;
      sprite.initialAngularVelocity = config.angularVelocity;
      sprite.motionRate = config.motionRate;
      const horizontalReach = sprite.armLength * Math.sin(MAX_PENDULUM_ANGLE) + sprite.bobRadius;
      sprite.dimensions = {
        width: Math.ceil(horizontalReach * 2),
        height: sprite.armLength + sprite.bobRadius + sprite.pivotRadius,
      };
    });
  }

  function updateMovingHazards() {
    movingHazards.forEach((hazard) => {
      const time = game.elapsedSeconds * hazard.speed + (hazard.phase || 0);
      hazard.x = hazard.baseX + Math.sin(time) * hazard.travel;
      const verticalTravel = typeof hazard.verticalTravel === "number"
        ? hazard.verticalTravel
        : 12;
      hazard.y = hazard.baseY + Math.sin(time * 1.7) * verticalTravel;
      hazard.collision.x = hazard.x;
      hazard.collision.y = hazard.y;
    });
  }

  function updateRotatingPlatforms() {
    rotatingPlatforms.forEach((platform) => {
      platform.angle = game.rotatingPlatformsPowered
        ? Math.sin(game.elapsedSeconds * platform.speed) * 0.62
        : 0;
    });
  }

  function updateTimedBarriers() {
    timedBarriers.forEach((barrier) => {
      const phase = (game.elapsedSeconds + barrier.phase) % barrier.period;
      barrier.isOpen = phase < barrier.openDuration;
    });
  }

  function advancePendulum(sprite, duration) {
    const steps = Math.max(1, Math.ceil(Math.abs(duration) / PHYSICS_STEP));
    const stepDuration = duration / steps;

    for (let step = 0; step < steps; step += 1) {
      const angularAcceleration = (
        -(GRAVITY / sprite.armLength) * Math.sin(sprite.angle)
        - sprite.damping * sprite.angularVelocity
      );
      sprite.angularVelocity += angularAcceleration * stepDuration;
      sprite.angle += sprite.angularVelocity * stepDuration;
    }
  }

  function updatePendulumPhysics(deltaSeconds) {
    physicsAccumulator += deltaSeconds;
    while (physicsAccumulator >= PHYSICS_STEP) {
      getActivePendulums().forEach((sprite, index) => {
        sprite.previousAngle = sprite.angle;
        const previousAngularVelocity = sprite.angularVelocity;
        advancePendulum(
          sprite,
          PHYSICS_STEP * game.swingSpeedMultiplier * sprite.motionRate,
        );
        if (previousAngularVelocity * sprite.angularVelocity < 0) {
          playSwingSound(index);
        }
      });
      physicsAccumulator -= PHYSICS_STEP;
      updateCollisionGeometry(getActivePendulums().map((sprite) => ({
        angle: sprite.angle,
        bob: {
          x: sprite.pivot.x + Math.sin(sprite.angle) * sprite.armLength,
          y: sprite.pivot.y + Math.cos(sprite.angle) * sprite.armLength,
        },
      })));
      detectPendulumCollisions();
    }
  }

  function resetPendulums() {
    getActivePendulums().forEach((sprite) => {
      sprite.angle = sprite.initialAngle;
      sprite.previousAngle = sprite.initialAngle;
      sprite.angularVelocity = sprite.initialAngularVelocity;
    });
    physicsAccumulator = 0;
  }

  function updateMechanismAnimations(deltaSeconds) {
    const bridgeTarget = game.bridgeExtended ? 1 : 0;
    const bridgeStep = 1.6 * deltaSeconds;
    game.bridgeProgress += Math.max(
      -bridgeStep,
      Math.min(bridgeStep, bridgeTarget - game.bridgeProgress),
    );

    const leverTarget = game.bridgeExtended ? -0.5 : 0.5;
    const leverStep = 3 * deltaSeconds;
    game.leverAngle += Math.max(
      -leverStep,
      Math.min(leverStep, leverTarget - game.leverAngle),
    );

    if (game.bridgeProgress >= 1) {
      checkLevelCompletion();
    }
  }

  function measurePendulumAlignment() {
    if (game.level >= 2) {
      let maxAngleDifference = 0;
      let aligned = true;

      getLevelTargets().forEach((target) => {
        const sprite = pendulumSprites[target.pendulumIndex];
        const angleDifference = Math.abs(sprite.angle - target.angle);
        maxAngleDifference = Math.max(maxAngleDifference, angleDifference);
        if (!isLevelTargetAligned(target)) aligned = false;
      });

      game.alignmentTelemetry = {
        aligned: aligned && (game.level < 3 || areAllPendulumsTuned()),
        maxAngleDifference,
        maxVelocityDifference: 0,
      };
      return game.alignmentTelemetry.aligned;
    }

    const readings = getActivePendulums().map((sprite) => ({
      angle: sprite.angle,
      normalizedVelocity: sprite.angularVelocity / Math.sqrt(GRAVITY / sprite.armLength),
    }));
    let maxAngleDifference = 0;
    let maxVelocityDifference = 0;
    let movingTogether = true;

    for (let first = 0; first < readings.length; first += 1) {
      for (let second = first + 1; second < readings.length; second += 1) {
        const firstReading = readings[first];
        const secondReading = readings[second];
        maxAngleDifference = Math.max(
          maxAngleDifference,
          Math.abs(firstReading.angle - secondReading.angle),
        );
        maxVelocityDifference = Math.max(
          maxVelocityDifference,
          Math.abs(firstReading.normalizedVelocity - secondReading.normalizedVelocity),
        );
        if (
          Math.sign(firstReading.normalizedVelocity) !== Math.sign(secondReading.normalizedVelocity)
          || Math.abs(firstReading.normalizedVelocity) < MIN_SYNC_VELOCITY
          || Math.abs(secondReading.normalizedVelocity) < MIN_SYNC_VELOCITY
        ) {
          movingTogether = false;
        }
      }
    }

    const aligned = (
      maxAngleDifference <= SYNC_ANGLE_TOLERANCE
      && maxVelocityDifference <= SYNC_VELOCITY_TOLERANCE
      && movingTogether
    );
    game.alignmentTelemetry = {
      aligned,
      maxAngleDifference,
      maxVelocityDifference,
    };
    return aligned;
  }

  function isLevelTargetAligned(target) {
    const sprite = pendulumSprites[target.pendulumIndex];
    return (
      Math.abs(sprite.angle - target.angle) <= getTargetTolerance()
      && Math.sign(sprite.angularVelocity) === target.direction
      && Math.abs(sprite.angularVelocity) >= MIN_SYNC_VELOCITY
    );
  }

  function getAlignedTargetCount() {
    return getAlignedTargets().length;
  }

  function getAlignedTargets() {
    return getLevelTargets().filter(isLevelTargetAligned);
  }

  function getSyncHoldDuration() {
    if (game.level === 5) return LEVEL_FIVE_SYNC_HOLD_DURATION;
    if (game.level === 4) return LEVEL_FOUR_SYNC_HOLD_DURATION;
    if (game.level === 3) return LEVEL_THREE_SYNC_HOLD_DURATION;
    return game.level === 2 ? LEVEL_TWO_SYNC_HOLD_DURATION : SYNC_HOLD_DURATION;
  }

  function getSyncWindowDuration() {
    if (game.level === 5) return LEVEL_FIVE_SYNC_WINDOW_DURATION;
    if (game.level === 4) return LEVEL_FOUR_SYNC_WINDOW_DURATION;
    if (game.level === 3) return LEVEL_THREE_SYNC_WINDOW_DURATION;
    return game.level === 2 ? LEVEL_TWO_SYNC_WINDOW_DURATION : SYNC_WINDOW_DURATION;
  }

  function getPerfectTimingTolerance() {
    if (game.level === 5) return LEVEL_FIVE_PERFECT_TIMING_TOLERANCE;
    if (game.level === 4) return LEVEL_FOUR_PERFECT_TIMING_TOLERANCE;
    if (game.level === 3) return LEVEL_THREE_PERFECT_TIMING_TOLERANCE;
    return game.level === 2
      ? LEVEL_TWO_PERFECT_TIMING_TOLERANCE
      : PERFECT_TIMING_TOLERANCE;
  }

  function getGoodTimingTolerance() {
    if (game.level === 5) return LEVEL_FIVE_GOOD_TIMING_TOLERANCE;
    if (game.level === 4) return LEVEL_FOUR_GOOD_TIMING_TOLERANCE;
    if (game.level === 3) return LEVEL_THREE_GOOD_TIMING_TOLERANCE;
    return game.level === 2
      ? LEVEL_TWO_GOOD_TIMING_TOLERANCE
      : GOOD_TIMING_TOLERANCE;
  }

  function updateSynchronization(deltaSeconds) {
    if (game.syncMatched) return;

    const aligned = measurePendulumAlignment();
    if (!game.gearAwake) {
      if (game.syncWindowOpen) {
        registerTimingMiss("Gear disengaged · timing opportunity missed");
      }
      game.syncHoldSeconds = 0;
      game.syncRequiresRearm = false;
      updateSynchronizationHud();
      return;
    }

    if (game.syncWindowOpen) {
      if (game.level === 1 && !aligned) {
        registerTimingMiss("Alignment slipped · wait for the next timing window");
        return;
      }
      if (game.elapsedSeconds - game.syncWindowStartedAt >= getSyncWindowDuration()) {
        registerTimingMiss("Timing window missed · let alignment reset to retry");
        return;
      }
      updateSynchronizationHud();
      return;
    }

    if (game.syncRequiresRearm) {
      if (!aligned) {
        game.syncRequiresRearm = false;
      }
      game.syncHoldSeconds = 0;
      updateSynchronizationHud();
      return;
    }

    if (aligned) {
      const holdDuration = getSyncHoldDuration();
      game.syncHoldSeconds = Math.min(
        holdDuration,
        game.syncHoldSeconds + deltaSeconds,
      );
      if (game.syncHoldSeconds >= holdDuration) {
        const now = game.elapsedSeconds;
        if (game.lastSyncWindowAt !== null) {
          const interval = now - game.lastSyncWindowAt;
          game.averageSyncInterval = game.averageSyncInterval === null
            ? interval
            : game.averageSyncInterval * 0.7 + interval * 0.3;
        }
        game.lastSyncWindowAt = now;
        game.syncWindowOpen = true;
        game.syncWindowStartedAt = now;
        game.syncWindowAlignmentError = game.alignmentTelemetry.maxAngleDifference;
      }
    } else {
      game.syncHoldSeconds = 0;
    }

    updateSynchronizationHud();
  }

  function registerTimingMiss(message) {
    game.timingAttempts += 1;
    game.timingMisses += 1;
    game.totalTimingAttempts += 1;
    game.totalTimingMisses += 1;
    game.syncWindowOpen = false;
    game.syncHoldSeconds = 0;
    game.syncRequiresRearm = game.alignmentTelemetry.aligned;
    game.inputFeedback = message;
    playTone(196, 0.13, 0.035, "triangle");
    updateHud();
  }

  function awardScore(points) {
    game.score += points;
    game.levelScore += points;
  }

  function applyCollisionPenalty() {
    const penalty = Math.min(COLLISION_SCORE_PENALTY, game.score);
    game.score -= penalty;
    game.levelScore -= penalty;
    return penalty;
  }

  function getTimingRewardLabel(score) {
    const accuracyBonus = Math.max(0, score - GOOD_SYNC_SCORE);
    return accuracyBonus > 0
      ? `+${score} points · +${accuracyBonus} accuracy bonus`
      : `+${score} points`;
  }

  function attemptSynchronization() {
    if (!canAcceptGameInput()) return;
    if (!game.gearAwake) {
      setInputFeedback("Engage the gear before attempting synchronization");
      return;
    }
    if (
      game.lastTimingInputAt !== null
      && game.elapsedSeconds - game.lastTimingInputAt < TIMING_INPUT_COOLDOWN
    ) {
      return;
    }
    game.lastTimingInputAt = game.elapsedSeconds;

    const aligned = measurePendulumAlignment();
    if (!game.syncWindowOpen) {
      game.timingAttempts += 1;
      game.timingMisses += 1;
      game.totalTimingAttempts += 1;
      game.totalTimingMisses += 1;
      game.syncHoldSeconds = 0;
      game.syncRequiresRearm = aligned;
      game.inputFeedback = "Early input · press Enter when HIT NOW appears";
      updateHud();
      return;
    }
    if (!aligned && game.level === 1) {
      registerTimingMiss("Alignment slipped · wait for the next timing window");
      return;
    }

    const windowPosition = game.elapsedSeconds - game.syncWindowStartedAt;
    const syncWindowDuration = getSyncWindowDuration();
    const centerError = Math.abs(windowPosition - syncWindowDuration / 2);
    const angleDifference = game.level >= 2
      ? game.syncWindowAlignmentError
      : game.alignmentTelemetry.maxAngleDifference;
    const angleTolerance = game.level >= 2
      ? getTargetTolerance()
      : SYNC_ANGLE_TOLERANCE;
    const angleError = angleDifference / angleTolerance;
    const velocityError = game.alignmentTelemetry.maxVelocityDifference / SYNC_VELOCITY_TOLERANCE;
    const alignmentError = game.level >= 2
      ? angleError
      : Math.max(angleError, velocityError);

    if (centerError <= getPerfectTimingTolerance() && alignmentError <= 0.5) {
      recordTimingHit("PERFECT", PERFECT_SYNC_SCORE);
    } else if (centerError <= getGoodTimingTolerance()) {
      recordTimingHit("GOOD", GOOD_SYNC_SCORE);
    } else {
      registerTimingMiss(centerError < syncWindowDuration / 2
        ? "Too early · wait for the center of the timing window"
        : "Too late · wait for the next synchronization window");
    }
  }

  function recordTimingHit(grade, score) {
    game.timingAttempts += 1;
    game.timingHits += 1;
    game.totalTimingAttempts += 1;
    game.totalTimingHits += 1;
    game.levelAccuracyBonus += Math.max(0, score - GOOD_SYNC_SCORE);
    game.totalAccuracyBonus += Math.max(0, score - GOOD_SYNC_SCORE);
    awardScore(score);
    playSynchronizationSound();
    const reward = getTimingRewardLabel(score);
    if (game.level >= 4) {
      const stages = getCurrentLevelStages();
      game.syncStage += 1;
      game.syncMatched = game.syncStage >= stages.length;
      game.advancedMechanismUnlocked = game.syncMatched;
      game.syncWindowOpen = false;
      game.syncHoldSeconds = 0;
      game.syncRequiresRearm = !game.syncMatched;
      if (game.level === 4) {
        if (game.syncStage === 1) {
          game.rotatingPlatformsPowered = true;
          activateMechanism("rotating-platforms", true);
        } else if (game.syncStage === 2) {
          game.barrierCircuitPowered = true;
          activateMechanism("barrier-circuit", true);
        }
      } else {
        activateMechanism(`resonance-stage-${game.syncStage}`, true);
      }
      addVisualEffect(WIDTH / 2, 220, "#9bc5a2", "synchronization");
      game.inputFeedback = game.syncMatched
        ? game.level === 5
          ? `${grade} timing · all four stages complete · final core unlocked · ${reward}`
          : `${grade} timing · final stage complete · relay unlocked · ${reward}`
        : `${grade} timing · stage ${game.syncStage}/${stages.length} complete · ${stages[game.syncStage].label} next · ${reward}`;
      updateHud();
      return;
    }

    game.syncMatched = true;
    game.advancedMechanismUnlocked = game.level >= 2;
    game.syncWindowOpen = false;
    game.syncHoldSeconds = getSyncHoldDuration();
    game.syncRequiresRearm = false;
    addVisualEffect(WIDTH / 2, 220, "#9bc5a2", "synchronization");
    game.inputFeedback = game.level >= 2
      ? `${grade} timing · ${getActivePendulums().length} pendulums aligned · ${game.level === 3 ? "relay unlocked" : "advanced mechanism unlocked"} · ${reward}`
      : `${grade} timing · bridge lever unlocked · ${reward}`;
    checkLevelCompletion();
    updateHud();
  }

  function updateSynchronizationHud() {
    hud.syncStat.classList.toggle("is-window-open", game.syncWindowOpen);
    hud.syncProgress.setAttribute(
      "aria-label",
      game.level >= 4
        ? `Stage ${getCurrentStageNumber()} ${getCurrentStageLabel()} alignment progress`
        : game.level === 3
          ? "Triple target alignment progress"
          : game.level === 2
            ? "Dual target alignment progress"
            : "Synchronization hold progress",
    );
    if (game.syncWindowOpen) {
      hud.syncProgress.max = getSyncWindowDuration();
      hud.syncProgress.value = Math.min(
        getSyncWindowDuration(),
        game.elapsedSeconds - game.syncWindowStartedAt,
      );
    } else if (
      game.level >= 3
      && !areAllPendulumsTuned()
      && game.syncHoldSeconds === 0
      && !game.syncMatched
    ) {
      hud.syncProgress.setAttribute("aria-label", "Pendulum phase adjustment progress");
      hud.syncProgress.max = getActivePendulums().length;
      hud.syncProgress.value = getTunedPendulumCount();
    } else if (game.level >= 2 && game.syncHoldSeconds === 0 && !game.syncMatched) {
      hud.syncProgress.setAttribute(
        "aria-label",
        game.level >= 4
          ? `Stage ${getCurrentStageNumber()} ${getCurrentStageLabel()} alignment progress`
          : game.level === 3
            ? "Triple target alignment progress"
            : "Dual target alignment progress",
      );
      hud.syncProgress.max = getLevelTargets().length;
      hud.syncProgress.value = getAlignedTargetCount();
    } else {
      hud.syncProgress.max = getSyncHoldDuration();
      hud.syncProgress.value = game.syncMatched
        ? getSyncHoldDuration()
        : game.syncHoldSeconds;
    }

    if (game.syncMatched) {
      hud.syncStatus.textContent = "MATCHED";
    } else if (game.isGameOver) {
      hud.syncStatus.textContent = "MISSED";
    } else if (!game.gearAwake) {
      hud.syncStatus.textContent = "LOCKED";
    } else if (game.syncWindowOpen) {
      hud.syncStatus.textContent = "HIT NOW";
    } else if (game.syncHoldSeconds > 0) {
      const progress = Math.floor(
        (game.syncHoldSeconds / getSyncHoldDuration()) * 100,
      );
      hud.syncStatus.textContent = `ALIGNING ${progress}%`;
    } else if (game.level >= 3 && !areAllPendulumsTuned()) {
      hud.syncStatus.textContent = `TUNE ${getTunedPendulumCount()}/3`;
    } else if (game.level >= 4) {
      const alignedLabels = getAlignedTargets().map((target) => target.label).join("+");
      hud.syncStatus.textContent = `S${getCurrentStageNumber()} ${alignedLabels || "--"} ${getAlignedTargetCount()}/${getLevelTargets().length}`;
    } else if (game.level === 3) {
      const alignedLabels = getAlignedTargets().map((target) => target.label).join("+");
      hud.syncStatus.textContent = `${alignedLabels || "--"} ${getAlignedTargetCount()}/3`;
    } else if (game.level === 2) {
      hud.syncStatus.textContent = `TARGETS ${getAlignedTargetCount()}/${getLevelTargets().length}`;
    } else if (game.averageSyncInterval !== null && game.lastSyncWindowAt !== null) {
      const timeToNext = game.averageSyncInterval - (
        game.elapsedSeconds - game.lastSyncWindowAt
      );
      hud.syncStatus.textContent = timeToNext > 0
        ? `NEXT ~${timeToNext.toFixed(1)}s`
        : "SEEKING";
    } else {
      hud.syncStatus.textContent = "SEEKING";
    }
  }

  function updateTimingHud() {
    const accuracy = game.timingAttempts === 0
      ? null
      : Math.round((game.timingHits / game.timingAttempts) * 100);
    hud.timingAccuracy.textContent = accuracy === null ? "--" : `${accuracy}%`;
    hud.timingRecord.textContent = `${game.timingHits} hits · ${game.timingMisses} misses`;
  }

  function adjustPendulumPhase(direction) {
    if (!canAcceptGameInput()) return;

    const index = game.selectedPendulumIndex;
    const adjustedPhase = game.phaseAdjustments[index] + direction * PHASE_STEP;
    const boundedPhase = Math.max(
      -MAX_PHASE_ADJUSTMENT,
      Math.min(MAX_PHASE_ADJUSTMENT, adjustedPhase),
    );
    const displayedPhase = Number(boundedPhase.toFixed(2));

    if (displayedPhase === game.phaseAdjustments[index]) {
      setInputFeedback("Phase limit reached · use the opposite arrow to adjust");
      return;
    }

    const sprite = getActivePendulums()[index];
    const phaseDelta = displayedPhase - game.phaseAdjustments[index];
    const naturalFrequency = Math.sqrt(GRAVITY / sprite.armLength) * sprite.motionRate;
    advancePendulum(sprite, phaseDelta / naturalFrequency);
    sprite.previousAngle = sprite.angle;
    game.phaseAdjustments[index] = displayedPhase;
    setInputFeedback(`Pendulum ${index + 1} phase ${displayedPhase >= 0 ? "+" : ""}${displayedPhase.toFixed(2)} rad`);
  }

  function adjustSwingSpeed(direction) {
    if (!canAcceptGameInput()) return;

    const speed = Number((
      game.swingSpeedMultiplier + direction * SWING_SPEED_STEP
    ).toFixed(1));
    const boundedSpeed = Math.max(MIN_SWING_SPEED, Math.min(MAX_SWING_SPEED, speed));
    if (boundedSpeed === game.swingSpeedMultiplier) {
      setInputFeedback("Swing speed limit reached · use the opposite arrow to adjust");
      return;
    }

    game.swingSpeedMultiplier = boundedSpeed;
    setInputFeedback(`Swing speed ${boundedSpeed.toFixed(1)}×`);
  }

  function applyGearImpulse() {
    getActivePendulums().forEach((sprite) => {
      sprite.angularVelocity = Math.max(
        -MAX_ANGULAR_VELOCITY,
        Math.min(MAX_ANGULAR_VELOCITY, sprite.angularVelocity + 0.55),
      );
    });
  }

  function pointInsideCircle(x, y, circle) {
    return Math.hypot(x - circle.x, y - circle.y) <= circle.radius;
  }

  function pointInsideRect(point, rect) {
    return (
      point.x >= rect.x
      && point.x <= rect.x + rect.width
      && point.y >= rect.y
      && point.y <= rect.y + rect.height
    );
  }

  function distanceToSegment(point, start, end) {
    const segmentX = end.x - start.x;
    const segmentY = end.y - start.y;
    const lengthSquared = segmentX * segmentX + segmentY * segmentY;
    const projection = lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(
        1,
        ((point.x - start.x) * segmentX + (point.y - start.y) * segmentY)
          / lengthSquared,
      ));
    const closestX = start.x + projection * segmentX;
    const closestY = start.y + projection * segmentY;
    return Math.hypot(point.x - closestX, point.y - closestY);
  }

  function segmentsIntersect(firstStart, firstEnd, secondStart, secondEnd) {
    const cross = (start, end, point) => (
      (end.x - start.x) * (point.y - start.y)
      - (end.y - start.y) * (point.x - start.x)
    );
    const firstSideA = cross(firstStart, firstEnd, secondStart);
    const firstSideB = cross(firstStart, firstEnd, secondEnd);
    const secondSideA = cross(secondStart, secondEnd, firstStart);
    const secondSideB = cross(secondStart, secondEnd, firstEnd);
    const epsilon = 0.000001;
    const isOnSegment = (start, end, point) => (
      point.x >= Math.min(start.x, end.x) - epsilon
      && point.x <= Math.max(start.x, end.x) + epsilon
      && point.y >= Math.min(start.y, end.y) - epsilon
      && point.y <= Math.max(start.y, end.y) + epsilon
    );

    return (
      (
        (firstSideA > epsilon && firstSideB < -epsilon)
        || (firstSideA < -epsilon && firstSideB > epsilon)
      )
      && (
        (secondSideA > epsilon && secondSideB < -epsilon)
        || (secondSideA < -epsilon && secondSideB > epsilon)
      )
    ) || (
      Math.abs(firstSideA) <= epsilon && isOnSegment(firstStart, firstEnd, secondStart)
    ) || (
      Math.abs(firstSideB) <= epsilon && isOnSegment(firstStart, firstEnd, secondEnd)
    ) || (
      Math.abs(secondSideA) <= epsilon && isOnSegment(secondStart, secondEnd, firstStart)
    ) || (
      Math.abs(secondSideB) <= epsilon && isOnSegment(secondStart, secondEnd, firstEnd)
    );
  }

  function capsuleIntersectsRect(capsule, rect) {
    if (pointInsideRect(capsule.start, rect) || pointInsideRect(capsule.end, rect)) {
      return true;
    }

    const topLeft = { x: rect.x, y: rect.y };
    const topRight = { x: rect.x + rect.width, y: rect.y };
    const bottomLeft = { x: rect.x, y: rect.y + rect.height };
    const bottomRight = { x: rect.x + rect.width, y: rect.y + rect.height };
    const edges = [
      [topLeft, topRight],
      [topRight, bottomRight],
      [bottomRight, bottomLeft],
      [bottomLeft, topLeft],
    ];

    if (edges.some(([start, end]) => (
      segmentsIntersect(capsule.start, capsule.end, start, end)
    ))) {
      return true;
    }

    const corners = [topLeft, topRight, bottomLeft, bottomRight];
    const cornerDistance = Math.min(...corners.map((corner) => (
      distanceToSegment(corner, capsule.start, capsule.end)
    )));
    const endpointDistance = Math.min(
      Math.hypot(
        capsule.start.x - Math.max(rect.x, Math.min(capsule.start.x, rect.x + rect.width)),
        capsule.start.y - Math.max(rect.y, Math.min(capsule.start.y, rect.y + rect.height)),
      ),
      Math.hypot(
        capsule.end.x - Math.max(rect.x, Math.min(capsule.end.x, rect.x + rect.width)),
        capsule.end.y - Math.max(rect.y, Math.min(capsule.end.y, rect.y + rect.height)),
      ),
    );
    return Math.min(cornerDistance, endpointDistance) <= capsule.radius;
  }

  function circleIntersectsRect(circle, rect) {
    const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
    return Math.hypot(circle.x - closestX, circle.y - closestY) <= circle.radius;
  }

  function capsuleIntersectsCircle(capsule, circle) {
    return distanceToSegment(circle, capsule.start, capsule.end)
      <= capsule.radius + circle.radius;
  }

  function distanceBetweenSegments(first, second) {
    if (segmentsIntersect(first.start, first.end, second.start, second.end)) return 0;
    return Math.min(
      distanceToSegment(first.start, second.start, second.end),
      distanceToSegment(first.end, second.start, second.end),
      distanceToSegment(second.start, first.start, first.end),
      distanceToSegment(second.end, first.start, first.end),
    );
  }

  function pendulumIntersectsTarget(pendulum, target) {
    if (target.type === "rect") {
      return (
        circleIntersectsRect(pendulum.pivot, target)
        || capsuleIntersectsRect(pendulum.arm, target)
        || circleIntersectsRect(pendulum.bob, target)
      );
    }
    if (target.type === "circle") {
      return (
        pointInsideCircle(pendulum.pivot.x, pendulum.pivot.y, {
          x: target.x,
          y: target.y,
          radius: target.radius + pendulum.pivot.radius,
        })
        || capsuleIntersectsCircle(pendulum.arm, target)
        || pointInsideCircle(pendulum.bob.x, pendulum.bob.y, {
          x: target.x,
          y: target.y,
          radius: target.radius + pendulum.bob.radius,
        })
      );
    }
    if (target.type === "capsule") {
      return (
        distanceToSegment(pendulum.pivot, target.start, target.end)
          <= target.radius + pendulum.pivot.radius
        || distanceBetweenSegments(pendulum.arm, target) <= pendulum.arm.radius + target.radius
        || distanceToSegment(pendulum.bob, target.start, target.end)
          <= target.radius + pendulum.bob.radius
      );
    }
    return false;
  }

  function addVisualEffect(x, y, color, type) {
    const duration = type === "collision" ? 0.55 : 0.9;
    game.visualEffects.push({ x, y, color, type, age: 0, duration });
    if (game.visualEffects.length > 40) {
      game.visualEffects.shift();
    }
  }

  function updateVisualEffects(deltaSeconds) {
    game.visualEffects.forEach((effect) => {
      effect.age += deltaSeconds;
    });
    game.visualEffects = game.visualEffects.filter(
      (effect) => effect.age < effect.duration,
    );
  }

  function drawVisualEffects() {
    game.visualEffects.forEach((effect) => {
      const progress = effect.age / effect.duration;
      const alpha = 1 - progress;
      const radius = 8 + progress * 34;
      const particleCount = effect.type === "collision" ? 8 : 12;
      context.save();
      context.globalAlpha = alpha;
      context.shadowColor = effect.color;
      context.shadowBlur = 12 * alpha;
      context.strokeStyle = effect.color;
      context.lineWidth = Math.max(1, 3 * alpha);
      context.beginPath();
      context.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = effect.color;
      for (let particle = 0; particle < particleCount; particle += 1) {
        const angle = (particle / particleCount) * Math.PI * 2;
        const distance = radius * (0.45 + progress * 0.55);
        context.beginPath();
        context.arc(
          effect.x + Math.cos(angle) * distance,
          effect.y + Math.sin(angle) * distance,
          Math.max(1.5, 3 * alpha),
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      context.restore();
    });
  }

  function getCollisionEffectPosition(target, pendulumGeometry) {
    if (target.type === "circle") {
      return { x: target.x, y: target.y };
    }
    if (target.type === "rect") {
      return {
        x: target.x + target.width / 2,
        y: target.y + target.height / 2,
      };
    }
    if (target.type === "capsule") {
      return {
        x: (target.start.x + target.end.x) / 2,
        y: (target.start.y + target.end.y) / 2,
      };
    }
    return pendulumGeometry.bob;
  }

  function detectPendulumCollisions() {
    const activeContacts = new Set();
    const targets = [
      ...game.collisionGeometry.platforms.map((target, index) => ({
        id: index < obstacleSprites.length ? obstacleSprites[index].id : bridgeSprite.id,
        ...target,
      })),
      ...game.collisionGeometry.mechanisms,
      ...game.collisionGeometry.hazards,
    ];

    game.collisionGeometry.pendulums.forEach((pendulumGeometry, index) => {
      const sprite = pendulumSprites[index];
      targets.forEach((target) => {
        if (!pendulumIntersectsTarget(pendulumGeometry, target)) return;

        const contactId = `${sprite.id}:${target.id}`;
        activeContacts.add(contactId);
        if (game.collisionContacts.has(contactId)) return;
        const isHazardCollision = game.collisionGeometry.hazards.some(
          (hazard) => hazard.id === target.id,
        );
        const effectPosition = getCollisionEffectPosition(target, pendulumGeometry);
        addVisualEffect(
          effectPosition.x,
          effectPosition.y,
          isHazardCollision ? "#e88968" : "#f0d496",
          "collision",
        );
        playCollisionSound(isHazardCollision);
        let penaltyMessage = "";
        if (isHazardCollision) {
          game.levelHazardCollisions += 1;
          game.totalHazardCollisions += 1;
          const penalty = applyCollisionPenalty();
          penaltyMessage = penalty > 0
            ? ` · -${penalty} points`
            : " · score already at zero";
        }

        if (target.id === "gear" && !game.gearAwake) {
          game.gearAwake = true;
          applyGearImpulse();
          activateMechanism("gear", true);
          setInputFeedback(`${sprite.id} struck the gear · mechanism engaged`);
          return;
        }

        if (target.id !== "gear") {
          sprite.angularVelocity *= -0.65;
          if (isHazardCollision && game.syncWindowOpen) {
            registerTimingMiss(`Moving hazard disrupted the precision timing window${penaltyMessage}`);
          } else {
            setInputFeedback(`${sprite.id} struck ${target.id} · swing deflected${penaltyMessage}`);
          }
        }
      });
    });

    game.collisionContacts = activeContacts;
  }

  function getPendulumPose(sprite) {
    const interpolation = physicsAccumulator / PHYSICS_STEP;
    const angle = sprite.previousAngle
      + (sprite.angle - sprite.previousAngle) * interpolation;
    const bob = {
      x: sprite.pivot.x + Math.sin(angle) * sprite.armLength,
      y: sprite.pivot.y + Math.cos(angle) * sprite.armLength,
    };

    return { angle, bob };
  }

  function updateCollisionGeometry(pendulumPoses) {
    game.collisionGeometry.platforms = obstacleSprites.map((sprite) => sprite.collision);
    if (game.bridgeProgress >= 1) {
      game.collisionGeometry.platforms.push(bridgeSprite.collision);
    }
    const movingHazardGeometry = movingHazards
      .filter((hazard) => hazard.level === game.level)
      .map((hazard) => ({ id: hazard.id, ...hazard.collision }));
    const barrierGeometry = game.level === 4
      ? timedBarriers.filter((barrier) => !barrier.isOpen).map((barrier) => ({
        id: barrier.id,
        type: "rect",
        x: barrier.x,
        y: barrier.y,
        width: barrier.width,
        height: barrier.height,
      }))
      : [];
    const rotatingPlatformGeometry = game.level === 4 && game.rotatingPlatformsPowered
      ? rotatingPlatforms.map((platform) => {
        const halfLength = platform.length / 2;
        const offsetX = Math.cos(platform.angle) * halfLength;
        const offsetY = Math.sin(platform.angle) * halfLength;
        return {
          id: platform.id,
          type: "capsule",
          start: { x: platform.x - offsetX, y: platform.y - offsetY },
          end: { x: platform.x + offsetX, y: platform.y + offsetY },
          radius: platform.width / 2,
        };
      })
      : [];
    game.collisionGeometry.hazards = [
      ...movingHazardGeometry,
      ...barrierGeometry,
      ...rotatingPlatformGeometry,
    ];

    game.collisionGeometry.mechanisms = mechanismSprites
      .filter((sprite) => game.level === 5
        ? sprite.id === "gear" || sprite.id === "final-core"
        : sprite.id !== "final-core")
      .map((sprite) => ({
        id: sprite.id,
        ...sprite.collision,
      }));

    game.collisionGeometry.pendulums = getActivePendulums().map((sprite, index) => {
      const pose = pendulumPoses[index];
      return {
        id: sprite.id,
        pivot: {
          type: "circle",
          x: sprite.pivot.x,
          y: sprite.pivot.y,
          radius: sprite.pivotRadius,
        },
        arm: {
          type: "capsule",
          start: sprite.pivot,
          end: pose.bob,
          radius: sprite.collision.armRadius,
        },
        bob: {
          type: "circle",
          x: pose.bob.x,
          y: pose.bob.y,
          radius: sprite.collision.bobRadius,
        },
      };
    });
  }

  const interactables = mechanismSprites;

  function resetGame(preserveCampaignResults = false) {
    if (!preserveCampaignResults) {
      game.score = Math.max(0, game.score - game.levelScore);
      game.totalAccuracyBonus = Math.max(
        0,
        game.totalAccuracyBonus - game.levelAccuracyBonus,
      );
      game.totalTimingAttempts = Math.max(
        0,
        game.totalTimingAttempts - game.timingAttempts,
      );
      game.totalTimingHits = Math.max(0, game.totalTimingHits - game.timingHits);
      game.totalTimingMisses = Math.max(
        0,
        game.totalTimingMisses - game.timingMisses,
      );
      game.totalHazardCollisions = Math.max(
        0,
        game.totalHazardCollisions - game.levelHazardCollisions,
      );
      game.totalSuccessfulActivations = Math.max(
        0,
        game.totalSuccessfulActivations - game.activatedMechanisms.size,
      );
    }

    configureLevel(game.level);
    game.elapsedSeconds = 0;
    sound.lastSwingCueAt.clear();
    game.isPaused = false;
    game.lastFrameTime = 0;
    game.gearAwake = false;
    game.bridgeExtended = false;
    game.bridgeProgress = 0;
    game.leverAngle = 0.5;
    game.levelScore = 0;
    game.levelAccuracyBonus = 0;
    game.levelHazardCollisions = 0;
    game.timeRemaining = ROUND_DURATION;
    game.activatedMechanisms.clear();
    game.relayEngaged = false;
    game.syncStage = 0;
    game.rotatingPlatformsPowered = false;
    game.barrierCircuitPowered = false;
    game.finalCoreActivated = false;
    game.isComplete = false;
    game.isGameOver = false;
    game.gameOverReason = null;
    game.victoryStartedAt = null;
    game.selectedPendulumIndex = 0;
    game.hoveredObject = null;
    canvas.style.cursor = "default";
    game.phaseAdjustments.fill(0);
    game.swingSpeedMultiplier = 1;
    game.syncHoldSeconds = 0;
    game.syncMatched = false;
    game.syncWindowOpen = false;
    game.syncWindowStartedAt = 0;
    game.syncRequiresRearm = false;
    game.lastSyncWindowAt = null;
    game.averageSyncInterval = null;
    game.timingAttempts = 0;
    game.timingHits = 0;
    game.timingMisses = 0;
    game.lastTimingInputAt = null;
    game.syncWindowAlignmentError = 0;
    game.advancedMechanismUnlocked = false;
    game.alignmentTelemetry = {
      aligned: false,
      maxAngleDifference: 0,
      maxVelocityDifference: 0,
    };
    game.collisionContacts.clear();
    game.visualEffects = [];
    sound.lastSwingCueAt.clear();
    resetPendulums();
    updateMovingHazards();
    updateRotatingPlatforms();
    updateTimedBarriers();
    const levelInstructions = game.level === 5
      ? "Level 5: tune all three pendulums, clear four synchronization stages, then activate the final core"
      : game.level === 4
        ? "Level 4: tune each pendulum, then synchronize A+B, B+C, and all three"
        : game.level === 3
        ? "Level 3: adjust the phase of each pendulum, align the runes, then hit Enter precisely"
        : game.level === 2
          ? "Level 2: align both rune targets together, then hit Enter precisely"
          : "Level 1: align the pair, then press Enter when HIT NOW appears";
    game.inputFeedback = preserveCampaignResults
      ? `Level ${game.level} unlocked · ${levelInstructions.replace(/^Level \d+: /, "")}`
      : levelInstructions;
    updateHud();
    startBackgroundMusic();
  }

  function formatTime(seconds) {
    const totalSeconds = Math.ceil(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const remainingSeconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  }

  function updateHud() {
    updateSynchronizationHud();
    updateTimingHud();
    const progress = game.level === 5
      ? Number(game.gearAwake) + game.syncStage + Number(game.finalCoreActivated)
      : Number(game.gearAwake)
        + Number(game.rotatingPlatformsPowered)
        + Number(game.barrierCircuitPowered)
        + Number(game.relayEngaged)
        + Number(game.bridgeExtended);
    hud.level.textContent = String(game.level).padStart(2, "0");
    hud.levelProgress.textContent = `${game.completedLevels.size} / 5 stages cleared`;
    hud.score.textContent = game.score.toLocaleString();
    hud.timer.textContent = formatTime(game.timeRemaining);
    hud.restartButton.textContent = game.isGameOver ? "Retry Level" : "Restart";
    hud.progress.max = getMechanismCount();
    hud.progress.value = progress;
    hud.progressText.textContent = `${progress} / ${getMechanismCount()}`;
    hud.timerStat.classList.toggle("is-warning", game.timeRemaining <= 20);
    hud.nextLevelButton.hidden = !(game.level < 5 && game.isComplete);
    const campaignAccuracy = game.totalTimingAttempts === 0
      ? 0
      : Math.round((game.totalTimingHits / game.totalTimingAttempts) * 100);
    hud.finalResults.hidden = game.level !== 5 || !game.isComplete;
    hud.finalScore.textContent = game.score.toLocaleString();
    hud.finalAccuracy.textContent = `${campaignAccuracy}%`;
    hud.finalAccuracyBonus.textContent = `+${game.totalAccuracyBonus.toLocaleString()}`;
    hud.finalTimingRecord.textContent = `${game.totalTimingHits} hits · ${game.totalTimingMisses} misses`;
    hud.finalActivations.textContent = String(game.totalSuccessfulActivations);
    hud.finalCollisions.textContent = String(game.totalHazardCollisions);
    hud.controls.textContent = game.level === 5
      ? "Level 5: clear A+C, A+B, B+C, then all three · Enter: narrow timing window · 1–3: select · ←/→: phase · ↑/↓: speed · G: gear · F: final core · Space: pause · R: restart"
      : game.level === 4
        ? "Level 4: sync A+B, then B+C, then all three · Enter: stage timing · 1–3: select · ←/→: phase · ↑/↓: speed · G: gear · E: relay · L: gate · Space: pause · R: restart"
        : game.level === 3
        ? "Level 3: tune each pendulum, then align all three runes · Enter: precision timing · 1–3: select · ←/→: phase · ↑/↓: speed · G: gear · E: relay · L: twin gate · Space: pause · R: restart"
        : game.level === 2
          ? "Level 2: align both rune targets at once and avoid the moving hazard · Enter: precision timing · 1–2: select pendulum · ←/→: phase · ↑/↓: swing speed · G/L: mechanisms · Space: pause · R: restart"
          : "Level 1: align the pair, then press Enter on HIT NOW · 1–2: select pendulum · ←/→: phase · ↑/↓: swing speed · G/L: mechanisms · Space: pause · R: restart";
    canvas.setAttribute(
      "aria-label",
      game.level === 5
        ? "Level 5 ultimate puzzle with three distinct pendulum rhythms, four sequential simultaneous synchronization targets, moving hazards, narrow timing windows, and a final core. Tune every pendulum, synchronize A+C, then A+B, B+C, and all three together. Press Enter during each narrow timing window, then activate the final core with F. Press 1, 2, or 3 to select a pendulum, Left and Right arrows to adjust phase, Up and Down arrows to adjust swing speed, G to wake the gear, Space to pause, and R to restart."
        : game.level === 4
          ? "Level 4 multi-stage puzzle with three pendulums, rotating platforms, timed barriers, shifting hazards, and linked mechanisms. Adjust each pendulum's phase, synchronize groups A+B, then B+C, then all three; press Enter during each timing window. Activate the powered relay with E and the final gate with L. Press 1, 2, or 3 to select pendulums, Left and Right arrows to adjust phase, Up and Down arrows to adjust swing speed, G to operate the gear, Space to pause, and R to restart."
          : game.level === 3
          ? "Level 3 master puzzle with three pendulums moving at different rhythms, three rune targets, two moving hazards, and linked gear, relay, and twin gate mechanisms. Adjust the phase of each pendulum, align all three runes at the same time, and press Enter during the precision timing window. Then engage the relay with E and open the twin gate with L. Press 1, 2, or 3 to select a pendulum, Left and Right arrows to adjust phase, Up and Down arrows to adjust swing speed, G to operate the gear, Space to pause, and R to restart."
          : game.level === 2
            ? "Level 2 advanced puzzle with two pendulums moving at different speeds, two rune targets, a moving hazard, a gear, and an advanced lever. Align both pendulums with their separate rune targets at the same time, hold the alignment, then press Enter during the precision timing window. Avoid the moving sweeper. Press 1 or 2 to select a pendulum, Left and Right arrows to adjust phase, Up and Down arrows to adjust swing speed, click or press G/L to operate mechanisms, Space to pause, and R to restart."
            : "Level 1 beginner puzzle with two swinging pendulums, platforms, a gear, and a bridge lever. Align both pendulums, then press Enter when the timing window opens. Click or press G to operate the gear; the center pendulum can also engage it on impact. Synchronize the pair to unlock the lever, then click it or press L to extend the bridge. Press 1 or 2 to select a pendulum, Left and Right arrows to adjust phase, Up and Down arrows to adjust swing speed, Space to pause, and R to restart.",
    );

    if (game.isComplete) {
      const completionMessage = game.level === 5
        ? "All four synchronization stages are clear and the final core is activated."
        : game.level === 4
          ? "Level 4 complete! All three synchronization stages and linked mechanisms are complete."
          : game.level === 3
          ? "Level 3 complete! All three pendulums are synchronized and the linked mechanisms are open."
          : game.level === 2
            ? "Level 2 complete! Both targets aligned and the advanced mechanism is open."
            : "Level 1 complete! The pair is synchronized and the bridge is open.";
      const levelScore = game.levelScore.toLocaleString();
      const campaignScore = game.score.toLocaleString();
      hud.status.textContent = game.level === 5
        ? `Campaign complete! ${completionMessage} Level score: ${levelScore}. Final score: ${campaignScore}.`
        : `${completionMessage} Level score: ${levelScore}. Campaign score: ${campaignScore}. Level ${game.level + 1} unlocked; select Next Level to continue.`;
    } else if (game.isGameOver) {
      hud.status.textContent = `${game.gameOverReason} Level score: ${game.levelScore.toLocaleString()}. Campaign score: ${game.score.toLocaleString()}. Select Retry Level to try again.`;
    } else if (game.isPaused) {
      hud.status.textContent = "Paused. Press Space to resume.";
    } else {
      hud.status.textContent = game.inputFeedback
        || "Align the pendulums, then press Enter when the timing window opens.";
    }
  }

  function canAcceptGameInput() {
    return !game.isPaused && !game.isComplete && !game.isGameOver;
  }

  function setInputFeedback(message) {
    game.inputFeedback = message;
    updateHud();
  }

  function isMechanismAvailable(object) {
    if (object.id === "gear") return !game.syncMatched;
    if (object.id === "final-core") {
      return game.level === 5 && game.syncMatched && !game.finalCoreActivated;
    }
    if (object.id === "relay") {
      return game.level >= 3 && game.level < 5 && game.syncMatched && !game.relayEngaged;
    }
    return game.level < 5
      && game.syncMatched
      && !game.bridgeExtended
      && (game.level < 3 || game.relayEngaged);
  }

  function activateMechanism(id, isActive) {
    if (isActive && !game.activatedMechanisms.has(id)) {
      game.activatedMechanisms.add(id);
      game.totalSuccessfulActivations += 1;
      awardScore(MECHANISM_SCORE);
      playActivationSound();
      const mechanism = mechanismSprites.find((sprite) => sprite.id === id);
      addVisualEffect(
        mechanism ? mechanism.x : WIDTH / 2,
        mechanism ? mechanism.y : 220,
        "#f0d496",
        "activation",
      );
    }
    checkLevelCompletion();
    updateHud();
  }

  function checkLevelCompletion() {
    if (
      !game.isComplete
      && game.gearAwake
      && game.bridgeExtended
      && game.syncMatched
      && (game.level < 2 || game.advancedMechanismUnlocked)
      && (game.level < 3 || game.level === 5 || game.relayEngaged)
      && (game.level !== 4 || (
        game.rotatingPlatformsPowered
        && game.barrierCircuitPowered
      ))
      && (game.level !== 5 || game.finalCoreActivated)
      && game.bridgeProgress >= 1
    ) {
      game.isComplete = true;
      game.completedLevels.add(game.level);
      playVictorySound();
      stopBackgroundMusic();
      game.inputFeedback = game.level === 5
        ? "Final core engaged · ultimate pathway unlocked"
        : game.level === 4
          ? "All synchronization stages complete · pathway unlocked"
          : game.level === 3
          ? "Linked gate mechanism open"
          : game.level === 2
            ? "Advanced mechanism open"
            : "Pathway unlocked";
      updateHud();
    }
  }

  function toggleMechanism(id) {
    if (!canAcceptGameInput()) return;

    if (id === "gear") {
      if (game.syncMatched) {
        setInputFeedback("Gear locked in its synchronized state");
        return;
      }
      game.gearAwake = !game.gearAwake;
      if (game.gearAwake) applyGearImpulse();
      activateMechanism(id, game.gearAwake);
      setInputFeedback(`Gear ${game.gearAwake ? "engaged" : "disengaged"}`);
    } else if (id === "final-core") {
      if (game.level !== 5 || !game.syncMatched) {
        setInputFeedback("Clear all four synchronization stages to unlock the final core");
        return;
      }
      if (game.finalCoreActivated) {
        setInputFeedback("Final core is already active · pathway extending");
        return;
      }
      game.finalCoreActivated = true;
      game.bridgeExtended = true;
      activateMechanism(id, true);
      setInputFeedback("Final core activated · bridge extending");
    } else if (id === "relay") {
      if (game.level === 5) {
        setInputFeedback("Activate the final core with F");
        return;
      }
      if (game.level < 3 || !game.syncMatched) {
        setInputFeedback(game.level === 4
          ? "Complete all three synchronization stages to unlock the relay"
          : "Synchronize all three pendulums to unlock the relay");
        return;
      }
      if (game.relayEngaged) {
        setInputFeedback("Relay is already engaged · open the twin gate");
        return;
      }
      game.relayEngaged = true;
      activateMechanism(id, true);
      setInputFeedback(game.level === 4
        ? "Relay engaged · final gate unlocked"
        : "Relay engaged · twin gate unlocked");
    } else if (id === "lever") {
      if (game.level === 5) {
        setInputFeedback("Activate the final core with F");
        return;
      }
      if (!game.syncMatched) {
        setInputFeedback("Synchronize the pendulums to unlock the bridge lever");
        return;
      }
      if (game.level >= 3 && !game.relayEngaged) {
        setInputFeedback(game.level === 4
          ? "Complete the three stages and engage the relay before opening the gate"
          : "Engage the relay with E before opening the twin gate");
        return;
      }
      if (game.bridgeExtended) {
        setInputFeedback("Bridge is already extended");
        return;
      }
      game.bridgeExtended = true;
      activateMechanism(id, game.bridgeExtended);
      setInputFeedback(game.level === 4
        ? "Final gate engaged · bridge extending"
        : game.level === 3
          ? "Twin gate engaged · bridge extending"
          : game.level === 2
            ? "Advanced lever engaged · mechanism opening"
            : "Lever engaged · pathway extending");
    }
  }

  function handleKeyboardInput(event) {
    const target = event.target;
    if (
      target instanceof HTMLElement
      && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
    ) {
      return;
    }
    if (
      target instanceof HTMLButtonElement
      && (event.code === "Space" || event.code === "Enter")
    ) {
      return;
    }

    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat && !game.isComplete && !game.isGameOver) {
        game.isPaused = !game.isPaused;
        game.inputFeedback = null;
        updateHud();
      }
      return;
    }

    if (event.code === "KeyR") {
      if (!event.repeat) resetGame();
      return;
    }

    if (event.code === "Enter") {
      event.preventDefault();
      if (!event.repeat) attemptSynchronization();
      return;
    }

    const isSpeedInput = event.code === "ArrowUp" || event.code === "ArrowDown";
    const isPhaseInput = event.code === "ArrowLeft" || event.code === "ArrowRight";
    const isArrowInput = isSpeedInput || isPhaseInput;
    if (isArrowInput) event.preventDefault();
    if (game.isComplete || game.isGameOver || event.repeat) return;

    const digitIndex = /^Digit([1-9])$/.exec(event.code);
    if (digitIndex && Number(digitIndex[1]) <= getActivePendulums().length) {
      if (!canAcceptGameInput()) return;
      game.selectedPendulumIndex = Number(digitIndex[1]) - 1;
      const phase = game.phaseAdjustments[game.selectedPendulumIndex];
      setInputFeedback(`Pendulum ${digitIndex[1]} selected · phase ${phase >= 0 ? "+" : ""}${phase.toFixed(2)} rad`);
      return;
    }

    if (isSpeedInput) {
      adjustSwingSpeed(event.code === "ArrowUp" ? 1 : -1);
      return;
    }

    if (isPhaseInput) {
      adjustPendulumPhase(event.code === "ArrowRight" ? 1 : -1);
      return;
    }

    if (event.code === "KeyG" || event.code === "KeyL") {
      toggleMechanism(event.code === "KeyG" ? "gear" : "lever");
      return;
    }

    if (event.code === "KeyE") {
      toggleMechanism("relay");
      return;
    }

    if (event.code === "KeyF") {
      toggleMechanism("final-core");
    }
  }

  window.addEventListener("keydown", (event) => {
    handleKeyboardInput(event);
  });

  canvas.addEventListener("pointermove", (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * HEIGHT;
    const hovered = canAcceptGameInput()
      ? interactables.find((object) => (
        isMechanismAvailable(object) && pointInsideCircle(x, y, object.collision)
      ))
      : null;

    game.hoveredObject = hovered ? hovered.id : null;
    canvas.style.cursor = hovered ? "pointer" : "default";
  });

  canvas.addEventListener("pointerleave", () => {
    game.hoveredObject = null;
    canvas.style.cursor = "default";
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (!canAcceptGameInput()) return;
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * HEIGHT;
    const target = interactables.find((object) => (
      isMechanismAvailable(object) && pointInsideCircle(x, y, object.collision)
    ));

    if (target) toggleMechanism(target.id);
  });

  hud.restartButton.addEventListener("click", () => {
    resetGame();
    canvas.focus();
  });

  hud.nextLevelButton.addEventListener("click", () => {
    if (
      game.level >= 5
      || !game.isComplete
      || !game.completedLevels.has(game.level)
    ) return;
    game.level += 1;
    resetGame(true);
    canvas.focus();
  });

  function drawStone(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
    context.strokeStyle = "rgba(25, 28, 29, 0.42)";
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    context.strokeStyle = "rgba(220, 184, 119, 0.12)";
    context.beginPath();
    context.moveTo(x + 4, y + 3);
    context.lineTo(x + width - 4, y + 3);
    context.stroke();
  }

  function drawBackdrop() {
    const wall = context.createLinearGradient(0, 0, 0, HEIGHT);
    wall.addColorStop(0, "#25313a");
    wall.addColorStop(0.7, "#554634");
    wall.addColorStop(1, "#261f1b");
    context.fillStyle = wall;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    for (let row = 0; row < 7; row += 1) {
      const y = 88 + row * 48;
      const offset = row % 2 === 0 ? 0 : -64;
      for (let x = offset; x < WIDTH; x += 128) {
        drawStone(x + 2, y, 126, 46, row % 2 ? "#4b4134" : "#514635");
      }
    }

    context.fillStyle = "rgba(13, 19, 22, 0.58)";
    context.fillRect(0, 0, WIDTH, 84);
    context.fillStyle = "#d5b879";
    context.font = "600 13px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("THE CLOCKWORK SANCTUM", WIDTH / 2, 34);
    context.fillStyle = "#b9a783";
    context.font = "12px system-ui, sans-serif";
    context.fillText(
      game.level >= 3
        ? game.level === 5
          ? "THE FINAL CLOCKWORK TRIAL"
          : game.level === 4
            ? "THE FOURTH CLOCKWORK TRIAL"
            : "A THREE-PENDULUM CLOCKWORK TRIAL"
        : "A TWO-PENDULUM CLOCKWORK TRIAL",
      WIDTH / 2,
      57,
    );
  }

  function drawLevelInstructions() {
    context.fillStyle = "rgba(20, 25, 27, 0.9)";
    context.fillRect(316, 74, 328, 106);
    context.strokeStyle = "rgba(211, 168, 85, 0.75)";
    context.lineWidth = 1;
    context.strokeRect(316, 74, 328, 106);
    context.textAlign = "left";
    context.fillStyle = "#e7d09e";
    context.font = "600 12px system-ui, sans-serif";
    context.fillText(
      game.level === 5
        ? "LEVEL 5 · ULTIMATE"
        : game.level === 4
          ? "LEVEL 4 · FINAL"
          : game.level === 3
            ? "LEVEL 3 · MASTER"
            : game.level === 2
              ? "LEVEL 2 · ADVANCED"
              : "LEVEL 1 · BEGINNER",
      330,
      94,
    );

    context.font = "12px system-ui, sans-serif";
    if (game.level === 5) {
      const stage = getCurrentStageNumber();
      context.fillStyle = game.syncMatched ? "#9bc5a2" : "#f4d276";
      context.fillText(
        `STAGE ${stage}/4 · SYNC ${getCurrentStageLabel()}`,
        330,
        116,
      );
      context.fillStyle = game.syncMatched ? "#9bc5a2" : game.syncWindowOpen ? "#f4d276" : "#b9a783";
      context.fillText(
        game.syncMatched
          ? "ALL STAGES CLEAR · PRESS F TO IGNITE THE CORE"
          : "NARROW TIMING WINDOW · PRESS ENTER ON FLASH",
        330,
        138,
      );
      context.fillStyle = "#d68c70";
      context.font = "11px system-ui, sans-serif";
      context.fillText("THREE DISTINCT RHYTHMS · DODGE BOTH MOVING ORBS", 330, 160);
      return;
    }

    if (game.level === 4) {
      const stage = getCurrentStageNumber();
      context.fillStyle = game.syncMatched ? "#9bc5a2" : "#f4d276";
      context.fillText(
        `STAGE ${stage}/3 · TUNE PHASES · SYNC ${getCurrentStageLabel()}`,
        330,
        116,
      );
      context.fillStyle = game.syncWindowOpen ? "#f4d276" : "#b9a783";
      context.fillText("PRESS ENTER IN THE TIMING WINDOW TO ADVANCE", 330, 138);
      context.fillStyle = "#d68c70";
      context.font = "11px system-ui, sans-serif";
      context.fillText("ROTATING PLATFORMS · TIMED BARRIERS · SHIFTING ORBS", 330, 160);
      return;
    }

    if (game.level === 3) {
      context.fillStyle = game.syncWindowOpen || game.syncMatched ? "#9bc5a2" : "#f4d276";
      context.fillText("1  ADJUST EACH PHASE, THEN ALIGN ALL THREE RUNES", 330, 116);
      context.fillStyle = game.syncMatched ? "#9bc5a2" : "#b9a783";
      context.fillText("2  PRESS ENTER IN THE PRECISION WINDOW", 330, 138);
      context.fillStyle = "#d68c70";
      context.font = "11px system-ui, sans-serif";
      context.fillText("GEAR → RELAY (E) → TWIN GATE (L) · AVOID SWEEPERS", 330, 160);
      return;
    }

    if (game.level === 2) {
      context.fillStyle = game.syncWindowOpen || game.syncMatched ? "#9bc5a2" : "#f4d276";
      context.fillText("1  ALIGN BOTH RUNE TARGETS AT THE SAME TIME", 330, 116);
      context.fillStyle = game.syncMatched
        ? "#9bc5a2"
        : game.syncWindowOpen
          ? "#f4d276"
          : "#b9a783";
      context.fillText("2  PRESS ENTER IN THE PRECISION WINDOW", 330, 138);
      context.fillStyle = "#d68c70";
      context.font = "11px system-ui, sans-serif";
      context.fillText(
        `DIFFERENT SWING RATES · AVOID THE SWEEPER (${pendulumSprites[0].motionRate.toFixed(2)}× / ${pendulumSprites[1].motionRate.toFixed(2)}×)`,
        330,
        160,
      );
      return;
    }

    const pairAligned = game.syncWindowOpen || game.syncMatched;
    context.fillStyle = pairAligned ? "#9bc5a2" : "#f4d276";
    context.fillText("1  ALIGN BOTH PENDULUMS · SELECT 1/2, USE ←/→", 330, 116);
    context.fillStyle = game.syncMatched
      ? "#9bc5a2"
      : game.syncWindowOpen
        ? "#f4d276"
        : "#b9a783";
    context.fillText("2  PRESS ENTER WHEN THE TIMING WINDOW OPENS", 330, 138);

    context.fillStyle = game.gearAwake ? "#9bc5a2" : "#b9a783";
    context.font = "11px system-ui, sans-serif";
    context.fillText(
      game.gearAwake
        ? "GEAR AWAKE · THE PAIR IS READY TO ALIGN"
        : "WAKE THE GEAR WITH G OR A CENTER-PENDULUM IMPACT",
      330,
      160,
    );
  }

  function drawArch(centerX, width, baseY) {
    const radius = width / 2;
    context.fillStyle = "#25241f";
    context.beginPath();
    context.moveTo(centerX - radius, baseY);
    context.arc(centerX, baseY, radius, Math.PI, 0);
    context.lineTo(centerX + radius, 472);
    context.lineTo(centerX - radius, 472);
    context.closePath();
    context.fill();

    context.strokeStyle = "#88704a";
    context.lineWidth = 7;
    context.beginPath();
    context.arc(centerX, baseY, radius + 3, Math.PI, 0);
    context.stroke();

    drawStone(centerX - radius - 7, baseY, 14, 472 - baseY, "#746044");
    drawStone(centerX + radius - 7, baseY, 14, 472 - baseY, "#746044");
  }

  function drawPlatform(sprite) {
    drawStone(sprite.x, sprite.y, sprite.width, 16, "#947b54");
    drawStone(sprite.x + 7, sprite.y + 16, sprite.width - 14, 18, "#514534");
    for (let mark = sprite.x + 20; mark < sprite.x + sprite.width - 8; mark += 36) {
      context.fillStyle = "rgba(216, 186, 128, 0.24)";
      context.fillRect(mark, sprite.y + 4, 3, 5);
    }
  }

  function drawGear(sprite, rotation, color) {
    context.save();
    context.translate(sprite.x, sprite.y);
    context.rotate(rotation);
    context.shadowColor = color;
    context.shadowBlur = color === "#7f8277" ? 0 : 13;
    context.strokeStyle = color;
    context.lineWidth = 9;
    context.lineJoin = "round";
    context.beginPath();
    for (let tooth = 0; tooth < 24; tooth += 1) {
      const angle = (tooth / 24) * Math.PI * 2;
      const toothRadius = tooth % 2 === 0 ? sprite.radius : sprite.radius - 7;
      const px = Math.cos(angle) * toothRadius;
      const py = Math.sin(angle) * toothRadius;
      if (tooth === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.stroke();
    context.fillStyle = "#3c3327";
    context.beginPath();
    context.arc(0, 0, sprite.radius - 9, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, sprite.radius - 13, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(-sprite.radius + 18, 0);
    context.lineTo(sprite.radius - 18, 0);
    context.moveTo(0, -sprite.radius + 18);
    context.lineTo(0, sprite.radius - 18);
    context.stroke();
    context.fillStyle = "#d5b879";
    context.beginPath();
    context.arc(0, 0, 6, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawRelay() {
    if (game.level < 3 || game.level === 5) return;

    drawGear(
      relaySprite,
      game.elapsedSeconds * (game.relayEngaged ? 1.2 : 0.35),
      game.relayEngaged ? "#9bc5a2" : game.syncMatched ? "#e4bd63" : "#7f8277",
    );
    context.fillStyle = game.relayEngaged ? "#9bc5a2" : "#b9a783";
    context.font = "600 9px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("RELAY · E", relaySprite.x, relaySprite.y - 31);
    if (game.syncMatched && !game.relayEngaged) {
      context.strokeStyle = "rgba(244, 210, 118, 0.72)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(
        relaySprite.x,
        relaySprite.y,
        relaySprite.collision.radius + 5 + Math.sin(game.elapsedSeconds * 5) * 2,
        0,
        Math.PI * 2,
      );
      context.stroke();
    }
  }

  function drawFinalCore() {
    if (game.level !== 5) return;

    const color = game.finalCoreActivated
      ? "#9bc5a2"
      : game.syncMatched
        ? "#e4bd63"
        : "#7f8277";
    drawGear(
      finalCoreSprite,
      game.elapsedSeconds * (game.finalCoreActivated ? 1.2 : 0.3),
      color,
    );
    context.fillStyle = game.finalCoreActivated ? "#9bc5a2" : "#b9a783";
    context.font = "600 9px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("FINAL CORE · F", finalCoreSprite.x, finalCoreSprite.y - 31);
    if (game.syncMatched && !game.finalCoreActivated) {
      context.strokeStyle = "rgba(244, 210, 118, 0.72)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(
        finalCoreSprite.x,
        finalCoreSprite.y,
        finalCoreSprite.collision.radius + 5 + Math.sin(game.elapsedSeconds * 5) * 2,
        0,
        Math.PI * 2,
      );
      context.stroke();
    }
    if (game.hoveredObject === "final-core") {
      context.strokeStyle = "#f0d892";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(
        finalCoreSprite.x,
        finalCoreSprite.y,
        finalCoreSprite.collision.radius + 8,
        0,
        Math.PI * 2,
      );
      context.stroke();
    }
  }

  function drawTorch(x, y) {
    context.fillStyle = "#35291d";
    context.fillRect(x - 5, y, 10, 32);
    context.fillStyle = "#b16b35";
    context.beginPath();
    context.moveTo(x, y - 25);
    context.quadraticCurveTo(x + 17, y - 6, x, y + 2);
    context.quadraticCurveTo(x - 13, y - 8, x, y - 25);
    context.fill();
    context.fillStyle = "#f4cc76";
    context.beginPath();
    context.ellipse(x, y - 10, 4, 10, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawPendulum(sprite, pose, isSelected) {
    context.strokeStyle = "#c0a36a";
    context.lineWidth = sprite.armWidth;
    context.beginPath();
    context.moveTo(sprite.pivot.x, sprite.pivot.y);
    context.lineTo(pose.bob.x, pose.bob.y);
    context.stroke();

    context.fillStyle = "#d2b778";
    context.beginPath();
    context.arc(sprite.pivot.x, sprite.pivot.y, sprite.pivotRadius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = sprite.color;
    context.shadowColor = sprite.color;
    context.shadowBlur = 9;
    context.beginPath();
    context.arc(pose.bob.x, pose.bob.y, sprite.bobRadius, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "#e3c782";
    context.lineWidth = 3;
    context.stroke();
    if (game.syncWindowOpen || game.syncMatched) {
      const pulse = (Math.sin(game.elapsedSeconds * 7) + 1) / 2;
      context.save();
      context.strokeStyle = game.syncMatched ? "#9bc5a2" : "#f4d276";
      context.globalAlpha = 0.55 + pulse * 0.35;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(
        pose.bob.x,
        pose.bob.y,
        sprite.bobRadius + 9 + pulse * 3,
        0,
        Math.PI * 2,
      );
      context.stroke();
      context.restore();
    }
    if (isSelected) {
      context.strokeStyle = "#f4e3b2";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(pose.bob.x, pose.bob.y, sprite.bobRadius + 7, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawPendulumTrail(sprite, angle) {
    const trailCount = 5;
    for (let index = trailCount; index > 0; index -= 1) {
      const trailAngle = angle - sprite.angularVelocity * 0.055 * index;
      const x = sprite.pivot.x + Math.sin(trailAngle) * sprite.armLength;
      const y = sprite.pivot.y + Math.cos(trailAngle) * sprite.armLength;
      context.save();
      context.globalAlpha = (trailCount - index + 1) * 0.075;
      context.fillStyle = sprite.color;
      context.beginPath();
      context.arc(x, y, sprite.bobRadius * (1 - index * 0.1), 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawRuneTargets() {
    if (game.level < 2) return;

    getLevelTargets().forEach((target) => {
      const sprite = pendulumSprites[target.pendulumIndex];
      const x = sprite.pivot.x + Math.sin(target.angle) * sprite.armLength;
      const y = sprite.pivot.y + Math.cos(target.angle) * sprite.armLength;
      const isAligned = game.syncMatched || isLevelTargetAligned(target);

      context.save();
      context.setLineDash([5, 4]);
      context.strokeStyle = isAligned ? "#9bc5a2" : "#e4bd63";
      context.shadowColor = context.strokeStyle;
      context.shadowBlur = game.syncWindowOpen || isAligned ? 12 : 0;
      context.lineWidth = game.syncWindowOpen ? 3 : 2;
      context.beginPath();
      context.arc(x, y, sprite.bobRadius + 8, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = isAligned ? "#9bc5a2" : "#e4bd63";
      context.shadowBlur = 0;
      context.font = "600 12px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText(target.label, x, y - sprite.bobRadius - 12);
      context.restore();
    });
  }

  function drawMovingHazards() {
    if (game.level < 2) return;

    movingHazards.filter((hazard) => hazard.level === game.level).forEach((hazard) => {
      context.save();
      context.strokeStyle = "rgba(221, 110, 82, 0.5)";
      context.lineWidth = 3;
      context.beginPath();
      if (typeof hazard.verticalTravel === "number") {
        context.ellipse(
          hazard.baseX,
          hazard.baseY,
          hazard.travel,
          hazard.verticalTravel,
          0,
          0,
          Math.PI * 2,
        );
      } else {
        context.moveTo(hazard.baseX - hazard.travel, hazard.baseY);
        context.lineTo(hazard.baseX + hazard.travel, hazard.baseY);
      }
      context.stroke();

      context.translate(hazard.x, hazard.y);
      context.rotate(game.elapsedSeconds * hazard.speed * 1.8);
      context.fillStyle = "#9c4c3d";
      context.strokeStyle = "#e88968";
      context.lineWidth = 2;
      context.beginPath();
      for (let point = 0; point < 8; point += 1) {
        const angle = (point / 8) * Math.PI * 2;
        const radius = point % 2 === 0 ? hazard.radius : hazard.radius * 0.68;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (point === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "#f3c981";
      context.beginPath();
      context.arc(0, 0, 4, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });
  }

  function drawRotatingPlatforms() {
    if (game.level !== 4) return;

    rotatingPlatforms.forEach((platform) => {
      context.save();
      context.translate(platform.x, platform.y);
      context.rotate(platform.angle);
      drawStone(
        -platform.length / 2,
        -platform.width / 2,
        platform.length,
        platform.width,
        game.rotatingPlatformsPowered ? "#b99b62" : "#635943",
      );
      context.restore();
    });
  }

  function drawTimedBarriers() {
    if (game.level !== 4) return;

    timedBarriers.forEach((barrier, index) => {
      context.fillStyle = barrier.isOpen ? "rgba(117, 169, 132, 0.34)" : "#a94e3d";
      context.strokeStyle = barrier.isOpen ? "#91c79d" : "#e88968";
      context.lineWidth = 2;
      context.setLineDash(barrier.isOpen ? [4, 5] : []);
      context.fillRect(barrier.x, barrier.y, barrier.width, barrier.height);
      context.strokeRect(barrier.x, barrier.y, barrier.width, barrier.height);
      context.setLineDash([]);
      context.fillStyle = barrier.isOpen ? "#9bc5a2" : "#e88968";
      context.font = "600 9px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText(
        `BARRIER ${index + 1} · ${barrier.isOpen ? "OPEN" : "CLOSED"}`,
        barrier.x + barrier.width / 2,
        barrier.y - 7,
      );
    });
  }

  function drawVictoryOverlay(timestamp) {
    if (game.victoryStartedAt === null) {
      game.victoryStartedAt = timestamp;
    }
    const celebrationSeconds = Math.max(0, (timestamp - game.victoryStartedAt) / 1000);

    context.fillStyle = "rgba(12, 16, 18, 0.76)";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    if (celebrationSeconds < 4) {
      const confettiColors = ["#f0d496", "#8fd1b5", "#e88968", "#91b5ed"];
      for (let index = 0; index < 36; index += 1) {
        const x = (index * 137 + Math.sin(celebrationSeconds * 3 + index) * 18 + WIDTH) % WIDTH;
        const y = ((celebrationSeconds * 115 + index * 43) % (HEIGHT + 24)) - 12;
        context.save();
        context.translate(x, y);
        context.rotate(celebrationSeconds * 2 + index);
        context.fillStyle = confettiColors[index % confettiColors.length];
        context.fillRect(-3, -6, 6, 12);
        context.restore();
      }
    }

    context.fillStyle = "rgba(35, 51, 53, 0.98)";
    context.fillRect(236, 164, 488, 212);
    context.strokeStyle = "#e4bd63";
    context.lineWidth = 3;
    context.strokeRect(236, 164, 488, 212);
    context.textAlign = "center";
    context.fillStyle = "#f5d98f";
    context.font = "700 30px system-ui, sans-serif";
    context.fillText(
      game.level === 5 ? "CAMPAIGN COMPLETE!" : `LEVEL ${game.level} COMPLETE!`,
      WIDTH / 2,
      218,
    );
    context.fillStyle = "#eef4f3";
    context.font = "600 17px system-ui, sans-serif";
    context.fillText(`Level score: ${game.levelScore.toLocaleString()}`, WIDTH / 2, 263);
    context.fillText(`Campaign score: ${game.score.toLocaleString()}`, WIDTH / 2, 291);
    context.fillStyle = "#b7c8ce";
    context.font = "14px system-ui, sans-serif";
    context.fillText(
      game.level === 5
        ? "All five levels cleared. Outstanding work!"
        : "Next level unlocked · select Next Level above to continue",
      WIDTH / 2,
      335,
    );
  }

  function drawFailureOverlay() {
    context.fillStyle = "rgba(12, 16, 18, 0.78)";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "rgba(45, 37, 37, 0.98)";
    context.fillRect(236, 164, 488, 212);
    context.strokeStyle = "#e88968";
    context.lineWidth = 3;
    context.strokeRect(236, 164, 488, 212);
    context.textAlign = "center";
    context.fillStyle = "#ffb092";
    context.font = "700 30px system-ui, sans-serif";
    context.fillText("LEVEL FAILED", WIDTH / 2, 218);
    context.fillStyle = "#eef4f3";
    context.font = "600 16px system-ui, sans-serif";
    context.fillText(game.gameOverReason, WIDTH / 2, 258);
    context.font = "15px system-ui, sans-serif";
    context.fillText(`Level score: ${game.levelScore.toLocaleString()}`, WIDTH / 2, 294);
    context.fillText(`Campaign score: ${game.score.toLocaleString()}`, WIDTH / 2, 320);
    context.fillStyle = "#b7c8ce";
    context.font = "14px system-ui, sans-serif";
    context.fillText("Select Retry Level above to try this stage again", WIDTH / 2, 350);
  }

  function drawStaticScene() {
    drawBackdrop();
    drawArch(248, 220, 208);
    drawArch(480, 220, 208);
    if (game.level >= 3) drawArch(712, 220, 208);
    drawStone(92, 176, 776, 14, "#786445");
    drawStone(104, 190, 752, 9, "#3d3529");
    obstacleSprites.forEach(drawPlatform);
    drawTorch(106, 352);
    drawTorch(854, 352);
  }

  function getStaticBackgroundCanvas() {
    if (staticBackgroundCanvas && staticBackgroundLevel === game.level) {
      return staticBackgroundCanvas;
    }
    if (typeof document.createElement !== "function") return null;

    const backgroundCanvas = document.createElement("canvas");
    backgroundCanvas.width = WIDTH;
    backgroundCanvas.height = HEIGHT;
    const backgroundContext = backgroundCanvas.getContext("2d");
    if (!backgroundContext) return null;

    const visibleContext = context;
    context = backgroundContext;
    try {
      drawStaticScene();
    } finally {
      context = visibleContext;
    }
    staticBackgroundCanvas = backgroundCanvas;
    staticBackgroundLevel = game.level;
    return staticBackgroundCanvas;
  }

  function renderScene(timestamp) {
    const pendulumPoses = getActivePendulums().map(getPendulumPose);
    updateCollisionGeometry(pendulumPoses);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    const staticBackground = getStaticBackgroundCanvas();
    if (staticBackground) {
      context.drawImage(staticBackground, 0, 0);
    } else {
      drawStaticScene();
    }
    drawLevelInstructions();

    if (game.bridgeProgress > 0) {
      const visibleWidth = bridgeSprite.width * game.bridgeProgress;
      if (visibleWidth >= 22) {
        drawPlatform({ ...bridgeSprite, width: visibleWidth });
      } else {
        context.fillStyle = "#b99b62";
        context.fillRect(bridgeSprite.x, bridgeSprite.y, visibleWidth, 10);
      }
      if (bridgeSprite.width - visibleWidth > 12) {
        context.setLineDash([8, 8]);
        context.strokeStyle = "#b99b62";
        context.lineWidth = 2;
        context.strokeRect(
          bridgeSprite.x + visibleWidth + 6,
          bridgeSprite.y - 1,
          bridgeSprite.width - visibleWidth - 12,
          15,
        );
        context.setLineDash([]);
      }
    } else {
      context.setLineDash([8, 8]);
      context.strokeStyle = game.syncMatched ? "#e4bd63" : "#b99b62";
      context.lineWidth = 2;
      context.strokeRect(
        bridgeSprite.x + 6,
        bridgeSprite.y - 1,
        bridgeSprite.width - 12,
        15,
      );
      context.setLineDash([]);
    }

    drawRotatingPlatforms();
    drawTimedBarriers();

    getActivePendulums().forEach((sprite, index) => {
      drawPendulumTrail(sprite, pendulumPoses[index].angle);
      drawPendulum(sprite, pendulumPoses[index], index === game.selectedPendulumIndex);
    });
    drawRuneTargets();
    drawMovingHazards();

    drawStone(435, 435, 90, 19, "#67553a");
    const gearColor = game.gearAwake ? "#e4bd63" : "#a78a53";
    const gearRotation = game.gearAwake ? game.elapsedSeconds * 0.8 : 0;
    drawGear(gearSprite, gearRotation, gearColor);
    if (game.hoveredObject === "gear") {
      context.strokeStyle = "#f0d892";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(gearSprite.x, gearSprite.y, gearSprite.collision.radius + 5, 0, Math.PI * 2);
      context.stroke();
    }

    drawRelay();
    drawStone(805, 402, 54, 30, "#76603e");
    if (game.level === 5) {
      drawFinalCore();
    } else {
      if (game.level >= 2) {
        context.fillStyle = game.advancedMechanismUnlocked ? "#e4bd63" : "#b9a783";
        context.font = "600 10px system-ui, sans-serif";
        context.textAlign = "center";
        context.fillText(
          game.level === 4 ? "FINAL GATE · L" : "TWIN GATE",
          leverSprite.x,
          leverSprite.y - 31,
        );
      }
      context.save();
      context.translate(leverSprite.x, leverSprite.y + 5);
      context.rotate(game.leverAngle);
      context.strokeStyle = game.syncMatched ? "#e4bd63" : "#756b59";
      context.shadowColor = game.bridgeExtended ? "#9bc5a2" : "#f4d276";
      context.shadowBlur = game.syncMatched ? 12 : 0;
      context.lineWidth = 7;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(0, 14);
      context.lineTo(0, -15);
      context.stroke();
      context.fillStyle = "#d4b670";
      context.shadowBlur = 0;
      context.beginPath();
      context.arc(0, -17, 7, 0, Math.PI * 2);
      context.fill();
      context.restore();
      if (game.syncMatched && !game.bridgeExtended) {
        context.strokeStyle = "rgba(244, 210, 118, 0.72)";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(
          leverSprite.x,
          leverSprite.y,
          leverSprite.collision.radius + 5 + Math.sin(game.elapsedSeconds * 5) * 2,
          0,
          Math.PI * 2,
        );
        context.stroke();
      }
      if (game.hoveredObject === "lever") {
        context.strokeStyle = "#f0d892";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(
          leverSprite.x,
          leverSprite.y,
          leverSprite.collision.radius + 8,
          0,
          Math.PI * 2,
        );
        context.stroke();
      }
    }

    drawVisualEffects();

    context.fillStyle = "#241f1a";
    context.fillRect(0, 492, WIDTH, 48);
    context.fillStyle = game.syncWindowOpen ? "#f4d276" : "#d9c69e";
    context.font = "13px system-ui, sans-serif";
    context.textAlign = "center";
    const footerMessage = game.isComplete
      ? game.level === 5
        ? "LEVEL 5 COMPLETE  •  THE FINAL CLOCKWORK CORE IS ACTIVE"
        : game.level === 4
          ? "LEVEL 4 COMPLETE  •  ALL THREE SYNCHRONIZATION STAGES CLEARED"
          : game.level === 3
            ? "LEVEL 3 COMPLETE  •  LINKED CLOCKWORK GATE OPEN"
            : game.level === 2
              ? "LEVEL 2 COMPLETE  •  ADVANCED TWIN GATE OPEN"
              : "LEVEL 1 COMPLETE  •  THE BRIDGE IS OPEN"
      : game.bridgeExtended
        ? "MECHANISM EXTENDING  •  PATHWAY UNLOCKING"
        : game.syncMatched
          ? game.level === 5
            ? "ALL FOUR STAGES CLEAR  •  PRESS F TO ACTIVATE THE FINAL CORE"
            : game.level >= 3
              ? game.relayEngaged
                ? game.level === 4
                  ? "ALL STAGES LINKED  •  PRESS L TO OPEN THE FINAL GATE"
                  : "RELAY LINKED  •  PRESS L TO OPEN THE TWIN GATE"
                : "SYNC COMPLETE  •  PRESS E TO ENGAGE THE RELAY"
            : game.level === 2
              ? "ADVANCED TWIN GATE UNLOCKED  •  PRESS L TO OPEN IT"
              : "RUNE LEVER UNLOCKED  •  PRESS L OR CLICK IT TO EXTEND THE BRIDGE"
          : game.syncWindowOpen
            ? game.level >= 2
              ? game.level >= 4
                ? `STAGE ${game.syncStage + 1}/${getCurrentLevelStages().length} · SYNC ${getCurrentStageLabel()} · PRESS ENTER`
                : game.level === 3
                  ? "TRIPLE RUNE WINDOW OPEN  •  PRESS ENTER PRECISELY"
                  : "DUAL TARGET WINDOW OPEN  •  PRESS ENTER PRECISELY"
              : "STEP 2/2  •  TIMING WINDOW OPEN  •  PRESS ENTER"
            : game.level === 5
              ? `LEVEL 5 · STAGE ${Math.min(game.syncStage + 1, levelFiveStages.length)}/4 · SYNC ${getCurrentStageLabel()}`
              : game.level === 4
                ? `LEVEL 4 · STAGE ${Math.min(game.syncStage + 1, levelFourStages.length)}/3 · TUNE AND SYNCHRONIZE ${getCurrentStageLabel()}`
              : game.level === 3
                ? "LEVEL 3  •  ADJUST THREE RHYTHMS  •  ALIGN ALL RUNES  •  AVOID BOTH SWEEPERS"
                : game.level === 2
                  ? "LEVEL 2  •  ALIGN BOTH RUNE TARGETS AT ONCE  •  AVOID THE SWEEPER"
                  : !game.gearAwake
                    ? "STEP 1/2  •  WAKE THE GEAR WITH G OR LET THE CENTER PENDULUM STRIKE IT"
                    : "STEP 1/2  •  ALIGN BOTH PENDULUMS, THEN WAIT FOR THE TIMING WINDOW";
    context.fillText(footerMessage, WIDTH / 2, 512);

    if (game.isComplete) {
      drawVictoryOverlay(timestamp);
    } else if (game.isGameOver) {
      drawFailureOverlay();
    } else if (game.isPaused) {
      context.fillStyle = "rgba(12, 16, 18, 0.58)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#f1dfb6";
      context.font = "600 30px system-ui, sans-serif";
      context.fillText("PAUSED", WIDTH / 2, HEIGHT / 2);
    }
  }

  function frame(timestamp) {
    const deltaSeconds = game.lastFrameTime
      ? Math.min((timestamp - game.lastFrameTime) / 1000, 0.05)
      : 0;
    const displayedTimeBeforeUpdate = Math.ceil(game.timeRemaining);
    game.lastFrameTime = timestamp;

    if (!game.isPaused && !game.isComplete && !game.isGameOver) {
      game.elapsedSeconds += deltaSeconds;
      updateVisualEffects(deltaSeconds);
      updateMovingHazards();
      updateRotatingPlatforms();
      updateTimedBarriers();
      updatePendulumPhysics(deltaSeconds);
      game.timeRemaining = Math.max(0, game.timeRemaining - deltaSeconds);
      if (game.timeRemaining === 0) {
        game.isGameOver = true;
        game.gameOverReason = "Time ran out before all level objectives were complete.";
        playCollisionSound(true);
        stopBackgroundMusic();
        if (game.syncWindowOpen) {
          registerTimingMiss("Time expired · synchronization window missed");
        }
      } else {
        updateSynchronization(deltaSeconds);
        updateMechanismAnimations(deltaSeconds);
      }
      if (Math.ceil(game.timeRemaining) !== displayedTimeBeforeUpdate || game.isGameOver) {
        updateHud();
      }
    }

    renderScene(timestamp);
    window.requestAnimationFrame(frame);
  }

  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  updateHud();
  window.requestAnimationFrame(frame);
})();