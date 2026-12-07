(() => {
  "use strict";

  const WIDTH = 960;
  const HEIGHT = 540;
  const LEVEL = 1;
  const ROUND_DURATION = 90;
  const MECHANISM_COUNT = 2;
  const MECHANISM_SCORE = 100;
  const canvas = document.getElementById("game-canvas");
  const context = canvas.getContext("2d");
  const hud = {
    level: document.getElementById("level-value"),
    score: document.getElementById("score-value"),
    timer: document.getElementById("timer-value"),
    timerStat: document.getElementById("timer-stat"),
    progress: document.getElementById("mechanism-progress"),
    progressText: document.getElementById("mechanism-progress-text"),
    status: document.getElementById("game-status"),
    restartButton: document.getElementById("restart-button"),
  };

  if (!context) {
    throw new Error("Unable to initialize the game canvas.");
  }

  const game = {
    scene: "clockwork-sanctum",
    elapsedSeconds: 0,
    isPaused: false,
    lastFrameTime: 0,
    gearAwake: false,
    bridgeExtended: false,
    hoveredObject: null,
    score: 0,
    timeRemaining: ROUND_DURATION,
    activatedMechanisms: new Set(),
    isComplete: false,
    isGameOver: false,
  };

  const interactables = [
    { id: "gear", x: 480, y: 416, radius: 34 },
    { id: "lever", x: 832, y: 376, radius: 28 },
  ];

  function resetGame() {
    game.elapsedSeconds = 0;
    game.isPaused = false;
    game.lastFrameTime = 0;
    game.gearAwake = false;
    game.bridgeExtended = false;
    game.score = 0;
    game.timeRemaining = ROUND_DURATION;
    game.activatedMechanisms.clear();
    game.isComplete = false;
    game.isGameOver = false;
    updateHud();
  }

  function formatTime(seconds) {
    const totalSeconds = Math.ceil(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const remainingSeconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  }

  function updateHud() {
    const progress = Number(game.gearAwake) + Number(game.bridgeExtended);
    hud.level.textContent = String(LEVEL).padStart(2, "0");
    hud.score.textContent = String(game.score);
    hud.timer.textContent = formatTime(game.timeRemaining);
    hud.progress.value = progress;
    hud.progressText.textContent = `${progress} / ${MECHANISM_COUNT}`;
    hud.timerStat.classList.toggle("is-warning", game.timeRemaining <= 20);

    if (game.isComplete) {
      hud.status.textContent = "Sanctum restored! Both mechanisms are active.";
    } else if (game.isGameOver) {
      hud.status.textContent = "Time expired. Restart to try again.";
    } else if (game.isPaused) {
      hud.status.textContent = "Paused. Press Space to resume.";
    } else {
      hud.status.textContent = "Activate both mechanisms before time runs out.";
    }
  }

  function activateMechanism(id, isActive) {
    if (isActive && !game.activatedMechanisms.has(id)) {
      game.activatedMechanisms.add(id);
      game.score += MECHANISM_SCORE;
    }
    if (game.gearAwake && game.bridgeExtended) {
      game.isComplete = true;
    }
    updateHud();
  }

  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      if (event.target === hud.restartButton || game.isComplete || game.isGameOver) return;
      event.preventDefault();
      if (!event.repeat) {
        game.isPaused = !game.isPaused;
        updateHud();
      }
    } else if (event.code === "KeyR" && !event.repeat) {
      resetGame();
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * HEIGHT;
    const hovered = interactables.find((object) => (
      Math.hypot(x - object.x, y - object.y) <= object.radius
    ));

    game.hoveredObject = hovered ? hovered.id : null;
    canvas.style.cursor = hovered ? "pointer" : "default";
  });

  canvas.addEventListener("pointerleave", () => {
    game.hoveredObject = null;
    canvas.style.cursor = "default";
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (game.isComplete || game.isGameOver) return;
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * HEIGHT;
    const target = interactables.find((object) => (
      Math.hypot(x - object.x, y - object.y) <= object.radius
    ));

    if (target && target.id === "gear") {
      game.gearAwake = !game.gearAwake;
      activateMechanism(target.id, game.gearAwake);
    } else if (target && target.id === "lever") {
      game.bridgeExtended = !game.bridgeExtended;
      activateMechanism(target.id, game.bridgeExtended);
    }
  });

  hud.restartButton.addEventListener("click", resetGame);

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
    context.fillText("AN ANCIENT MECHANISM STIRS BENEATH THE STONE", WIDTH / 2, 57);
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

  function drawPlatform(x, y, width) {
    drawStone(x, y, width, 16, "#947b54");
    drawStone(x + 7, y + 16, width - 14, 18, "#514534");
    for (let mark = x + 20; mark < x + width - 8; mark += 36) {
      context.fillStyle = "rgba(216, 186, 128, 0.24)";
      context.fillRect(mark, y + 4, 3, 5);
    }
  }

  function drawGear(x, y, radius, rotation, color) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.strokeStyle = color;
    context.lineWidth = 9;
    context.lineJoin = "round";
    context.beginPath();
    for (let tooth = 0; tooth < 24; tooth += 1) {
      const angle = (tooth / 24) * Math.PI * 2;
      const toothRadius = tooth % 2 === 0 ? radius : radius - 7;
      const px = Math.cos(angle) * toothRadius;
      const py = Math.sin(angle) * toothRadius;
      if (tooth === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.stroke();
    context.fillStyle = "#3c3327";
    context.beginPath();
    context.arc(0, 0, radius - 9, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, radius - 13, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(-radius + 18, 0);
    context.lineTo(radius - 18, 0);
    context.moveTo(0, -radius + 18);
    context.lineTo(0, radius - 18);
    context.stroke();
    context.fillStyle = "#d5b879";
    context.beginPath();
    context.arc(0, 0, 6, 0, Math.PI * 2);
    context.fill();
    context.restore();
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

  function drawPendulum(centerX, pivotY, length, angle, color) {
    const bobX = centerX + Math.sin(angle) * length;
    const bobY = pivotY + Math.cos(angle) * length;

    context.strokeStyle = "#c0a36a";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(centerX, pivotY);
    context.lineTo(bobX, bobY);
    context.stroke();

    context.fillStyle = "#d2b778";
    context.beginPath();
    context.arc(centerX, pivotY, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = color;
    context.beginPath();
    context.arc(bobX, bobY, 18, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#e3c782";
    context.lineWidth = 3;
    context.stroke();
  }

  function renderScene() {
    context.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackdrop();
    drawArch(248, 220, 208);
    drawArch(480, 220, 208);
    drawArch(712, 220, 208);

    drawStone(92, 176, 776, 14, "#786445");
    drawStone(104, 190, 752, 9, "#3d3529");
    drawPlatform(72, 432, 210);
    drawPlatform(348, 454, 264);
    drawPlatform(684, 432, 204);

    if (game.bridgeExtended) {
      drawPlatform(574, 432, 112);
    } else {
      context.setLineDash([8, 8]);
      context.strokeStyle = "#b99b62";
      context.lineWidth = 2;
      context.strokeRect(580, 431, 96, 15);
      context.setLineDash([]);
    }

    drawTorch(106, 352);
    drawTorch(854, 352);

    const pendulumXs = [280, 480, 680];
    pendulumXs.forEach((centerX, index) => {
      const speed = game.gearAwake ? 1.65 : 1.1;
      const amplitude = game.gearAwake ? 0.52 : 0.34;
      const angle = Math.sin(game.elapsedSeconds * speed + index * 0.68) * amplitude;
      drawPendulum(centerX, 198, 185, angle, index === 1 ? "#d28c48" : "#67a99a");
    });

    drawStone(435, 435, 90, 19, "#67553a");
    const gearColor = game.gearAwake ? "#e4bd63" : "#a78a53";
    const gearRotation = game.gearAwake ? game.elapsedSeconds * 0.8 : 0;
    drawGear(480, 416, 27, gearRotation, gearColor);
    if (game.hoveredObject === "gear") {
      context.strokeStyle = "#f0d892";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(480, 416, 39, 0, Math.PI * 2);
      context.stroke();
    }

    drawStone(805, 402, 54, 30, "#76603e");
    context.save();
    context.translate(832, 381);
    context.rotate(game.bridgeExtended ? -0.5 : 0.5);
    context.strokeStyle = game.bridgeExtended ? "#e4bd63" : "#ae8d54";
    context.lineWidth = 7;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(0, 14);
    context.lineTo(0, -15);
    context.stroke();
    context.fillStyle = "#d4b670";
    context.beginPath();
    context.arc(0, -17, 7, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (game.hoveredObject === "lever") {
      context.strokeStyle = "#f0d892";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(832, 376, 36, 0, Math.PI * 2);
      context.stroke();
    }

    context.fillStyle = "#241f1a";
    context.fillRect(0, 492, WIDTH, 48);
    context.fillStyle = "#d9c69e";
    context.font = "13px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("CLICK THE BRASS GEAR TO WAKE THE PENDULUMS  •  TURN THE RUNE LEVER TO EXTEND THE BRIDGE", WIDTH / 2, 512);

    if (game.isPaused || game.isComplete || game.isGameOver) {
      context.fillStyle = "rgba(12, 16, 18, 0.58)";
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = "#f1dfb6";
      context.font = "600 30px system-ui, sans-serif";
      const message = game.isComplete
        ? "SANCTUM RESTORED"
        : game.isGameOver
          ? "TIME EXPIRED"
          : "PAUSED";
      context.fillText(message, WIDTH / 2, HEIGHT / 2);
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
      game.timeRemaining = Math.max(0, game.timeRemaining - deltaSeconds);
      if (game.timeRemaining === 0) {
        game.isGameOver = true;
      }
      if (Math.ceil(game.timeRemaining) !== displayedTimeBeforeUpdate || game.isGameOver) {
        updateHud();
      }
    }

    renderScene();
    window.requestAnimationFrame(frame);
  }

  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  updateHud();
  window.requestAnimationFrame(frame);
})();