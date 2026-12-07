(() => {
  "use strict";

  const WIDTH = 960;
  const HEIGHT = 540;
  const canvas = document.getElementById("game-canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Unable to initialize the game canvas.");
  }

  const input = {
    keysDown: new Set(),
  };

  const game = {
    scene: "pendulum",
    elapsedSeconds: 0,
    isPaused: false,
    lastFrameTime: 0,
  };

  function resetGame() {
    game.elapsedSeconds = 0;
    game.isPaused = false;
  }

  window.addEventListener("keydown", (event) => {
    input.keysDown.add(event.code);

    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) game.isPaused = !game.isPaused;
    } else if (event.code === "KeyR" && !event.repeat) {
      resetGame();
    }
  });

  window.addEventListener("keyup", (event) => {
    input.keysDown.delete(event.code);
  });

  window.addEventListener("blur", () => {
    input.keysDown.clear();
  });

  function drawPendulum(centerX, pivotY, length, angle, color) {
    const bobX = centerX + Math.sin(angle) * length;
    const bobY = pivotY + Math.cos(angle) * length;

    context.strokeStyle = "#94a9b0";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(centerX, pivotY);
    context.lineTo(bobX, bobY);
    context.stroke();

    context.fillStyle = color;
    context.beginPath();
    context.arc(bobX, bobY, 15, 0, Math.PI * 2);
    context.fill();
  }

  function renderScene() {
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#182630";
    context.fillRect(0, 0, WIDTH, HEIGHT);

    context.fillStyle = "#eef4f3";
    context.font = "600 28px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("Pendulum Synchronization", WIDTH / 2, 58);

    const pivotY = 150;
    const length = 230;
    const pendulumCount = 5;
    const spacing = WIDTH / (pendulumCount + 1);
    const speed = 1.5;

    context.fillStyle = "#40545e";
    context.fillRect(100, pivotY - 5, WIDTH - 200, 10);

    for (let index = 0; index < pendulumCount; index += 1) {
      const centerX = spacing * (index + 1);
      const phaseOffset = index * 0.16;
      const angle = Math.sin(game.elapsedSeconds * speed + phaseOffset) * 0.45;

      context.fillStyle = "#bac9cc";
      context.beginPath();
      context.arc(centerX, pivotY, 6, 0, Math.PI * 2);
      context.fill();

      drawPendulum(centerX, pivotY, length, angle, index % 2 === 0 ? "#57c4b8" : "#f0b35b");
    }

    context.fillStyle = "#b7c8ce";
    context.font = "16px system-ui, sans-serif";
    context.fillText(
      game.isPaused ? "Paused" : "Ready",
      WIDTH / 2,
      HEIGHT - 46,
    );
  }

  function frame(timestamp) {
    const deltaSeconds = game.lastFrameTime
      ? Math.min((timestamp - game.lastFrameTime) / 1000, 0.05)
      : 0;
    game.lastFrameTime = timestamp;

    if (!game.isPaused) {
      game.elapsedSeconds += deltaSeconds;
    }

    renderScene();
    window.requestAnimationFrame(frame);
  }

  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  window.requestAnimationFrame(frame);
})();