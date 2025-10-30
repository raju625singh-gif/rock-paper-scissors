const buttons = document.querySelectorAll(".btn");
const userChoiceDisplay = document.getElementById("user-choice");
const computerChoiceDisplay = document.getElementById("computer-choice");
const resultDisplay = document.getElementById("result");
const userScoreDisplay = document.getElementById("user-score");
const computerScoreDisplay = document.getElementById("computer-score");
const resetBtn = document.querySelector(".reset-btn");

const winSound = document.getElementById("win-sound");
const loseSound = document.getElementById("lose-sound");
const clickSound = document.getElementById("click-sound");

let userScore = 0;
let computerScore = 0;

buttons.forEach(button => {
  button.addEventListener("click", () => {
    clickSound.play();
    const userChoice = button.getAttribute("data-choice");
    const computerChoice = getComputerChoice();
    const result = getResult(userChoice, computerChoice);

    userChoiceDisplay.textContent = `You chose: ${userChoice}`;
    computerChoiceDisplay.textContent = `Computer chose: ${computerChoice}`;
    resultDisplay.textContent = `Result: ${result.text}`;
    resultDisplay.style.color = result.color;

    animateResult();

    if (result.text.includes("You Win")) {
      userScore++;
      winSound.play();
      createEmoji("🎉");
    } else if (result.text.includes("Computer Wins")) {
      computerScore++;
      loseSound.play();
      createEmoji("💀");
    }

    updateScore();
  });
});

function getComputerChoice() {
  const choices = ["stone", "paper", "scissors"];
  return choices[Math.floor(Math.random() * 3)];
}

function getResult(user, comp) {
  if (user === comp) return { text: "It's a Draw 😐", color: "#ffff00" };
  if (
    (user === "stone" && comp === "scissors") ||
    (user === "paper" && comp === "stone") ||
    (user === "scissors" && comp === "paper")
  ) {
    return { text: "You Win 🎉", color: "#00ff99" };
  }
  return { text: "Computer Wins 💀", color: "#ff33cc" };
}

function updateScore() {
  userScoreDisplay.textContent = userScore;
  computerScoreDisplay.textContent = computerScore;
}

resetBtn.addEventListener("click", () => {
  userScore = 0;
  computerScore = 0;
  updateScore();
  userChoiceDisplay.textContent = "You chose: -";
  computerChoiceDisplay.textContent = "Computer chose: -";
  resultDisplay.textContent = "Result: -";
  resultDisplay.style.color = "#fff";
});

function animateResult() {
  resultDisplay.classList.remove("pop");
  void resultDisplay.offsetWidth;
  resultDisplay.classList.add("pop");
}

function createEmoji(symbol) {
  const emoji = document.createElement("div");
  emoji.textContent = symbol;
  emoji.className = "floating-emoji";
  emoji.style.left = Math.random() * 80 + "%";
  document.body.appendChild(emoji);
  setTimeout(() => emoji.remove(), 1500);
}

// Floating emoji animation
const style = document.createElement("style");
style.innerHTML = `
.floating-emoji {
  position: fixed;
  bottom: 0;
  font-size: 2rem;
  animation: floatUp 1.5s ease forwards;
}
@keyframes floatUp {
  0% { transform: translateY(0); opacity: 1; }
  100% { transform: translateY(-200px); opacity: 0; }
}`;
document.head.appendChild(style);
