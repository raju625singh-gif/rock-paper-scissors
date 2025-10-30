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

// --- Simple front-end auth (localStorage) ---
const authModal = document.getElementById('auth-modal');
const tabLogin = document.getElementById('tab-login');
const tabSignup = document.getElementById('tab-signup');
const authForm = document.getElementById('auth-form');
const authUsername = document.getElementById('auth-username');
const authPassword = document.getElementById('auth-password');
const authSubmit = document.getElementById('auth-submit');
const guestBtn = document.getElementById('guest-btn');
const authCloseBtn = document.getElementById('auth-close');
const navOnlineBtn = document.getElementById('nav-online-btn');
const onlineModal = document.getElementById('online-modal');
const onlineCloseBtn = document.getElementById('online-close');
const findMatchBtn = document.getElementById('find-match-btn');
const cancelMatchBtn = document.getElementById('cancel-match-btn');
const onlineStatus = document.getElementById('online-status');
const onlinePlayersDiv = document.getElementById('online-players');

// Socket and online state
let socket = null;
let onlineConnected = false;
let inQueue = false;
let currentMatch = null; // { room, opponentId, opponentName }
let myMove = null;
let opponentMove = null;
const SERVER_URL = 'http://localhost:3000'; // change when deploying server
const userBar = document.getElementById('user-bar');
const currentUserSpan = document.getElementById('current-user');
const logoutBtn = document.getElementById('logout-btn');

// Nav buttons
const navLoginBtn = document.getElementById('nav-login-btn');
const navSignupBtn = document.getElementById('nav-signup-btn');
const navGuestBtn = document.getElementById('nav-guest-btn');

let currentUser = null; // null = not signed in; 'Guest' = guest

function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem('rps_users') || '{}');
  } catch (e) {
    return {};
  }
}

function saveUsers(users) {
  localStorage.setItem('rps_users', JSON.stringify(users));
}

function loadScores() {
  try {
    return JSON.parse(localStorage.getItem('rps_scores') || '{}');
  } catch (e) {
    return {};
  }
}

function saveScores(scores) {
  localStorage.setItem('rps_scores', JSON.stringify(scores));
}

function setCurrentUser(username) {
  currentUser = username;
  if (username && username !== 'Guest') {
    localStorage.setItem('rps_currentUser', username);
  } else {
    sessionStorage.setItem('rps_guest', '1');
  }
  updateAuthUI();
}

function clearCurrentUser() {
  currentUser = null;
  localStorage.removeItem('rps_currentUser');
  sessionStorage.removeItem('rps_guest');
  updateAuthUI();
}

function updateAuthUI() {
  if (currentUser && currentUser !== 'Guest') {
    currentUserSpan.textContent = `Signed in: ${currentUser}`;
    logoutBtn.style.display = 'inline-block';
    hideAuthModal();
  } else if (currentUser === 'Guest') {
    currentUserSpan.textContent = 'Playing as Guest';
    logoutBtn.style.display = 'inline-block';
    hideAuthModal();
  } else {
    currentUserSpan.textContent = 'Not signed in';
    logoutBtn.style.display = 'none';
    // Do not show the auth modal automatically; the user can open it from the nav
    hideAuthModal();
  }
  // load persisted scores for user if any
  if (currentUser && currentUser !== 'Guest') {
    const scores = loadScores();
    const s = scores[currentUser] || { userScore: 0, computerScore: 0 };
    userScore = s.userScore;
    computerScore = s.computerScore;
    updateScore();
  }
}

function showAuthModal() {
  authModal.style.display = 'flex';
  // focus the username input for quick entry
  setTimeout(() => authUsername && authUsername.focus(), 80);
}

function hideAuthModal() {
  authModal.style.display = 'none';
  // clear password field for privacy
  if (authPassword) authPassword.value = '';
}

function showOnlineModal() {
  onlineModal.style.display = 'flex';
  // open socket if not already
  if (!socket) connectSocket();
}

function hideOnlineModal() {
  onlineModal.style.display = 'none';
}

function connectSocket() {
  if (socket) return;
  try {
    socket = io(SERVER_URL, { autoConnect: true });
  } catch (e) {
    onlineStatus.textContent = 'Socket.IO client not available';
    return;
  }

  socket.on('connect', () => {
    onlineConnected = true;
    onlineStatus.textContent = 'Connected as ' + (currentUser || 'Guest');
    // announce username
    const usernameForServer = currentUser && currentUser !== 'Guest' ? currentUser : ('Guest-' + socket.id.slice(0,5));
    socket.emit('join', { username: usernameForServer });
  });

  socket.on('presence', (list) => {
    // list: array of {id, username}
    onlinePlayersDiv.innerHTML = '';
    if (!list || list.length === 0) {
      onlinePlayersDiv.textContent = 'No players online';
      return;
    }
    list.forEach(p => {
      const el = document.createElement('div');
      el.className = 'online-player';
      el.textContent = p.username + (p.id === socket.id ? ' (you)' : '');
      onlinePlayersDiv.appendChild(el);
    });
  });

  socket.on('match_found', (payload) => {
    // payload: { room, opponentId, opponentName }
    currentMatch = payload;
    inQueue = false;
    onlineStatus.textContent = 'Matched with ' + payload.opponentName;
    // join room has been handled on server; now start online mode
    alert('Matched with ' + payload.opponentName + '. Start playing!');
  });

  socket.on('match_cancelled', () => {
    inQueue = false;
    onlineStatus.textContent = 'Matchmaking cancelled';
  });

  socket.on('opponent_move', (data) => {
    opponentMove = data.move;
    if (myMove) {
      // both moves ready, compute result
      const result = getResult(myMove, opponentMove);
      resultDisplay.textContent = `Result: ${result.text}`;
      resultDisplay.style.color = result.color;
      if (result.text.includes('You Win')) { userScore++; winSound.play(); }
      else if (result.text.includes('Computer Wins')) { computerScore++; loseSound.play(); }
      updateScore();
      // reset picks for next round
      myMove = null; opponentMove = null;
    } else {
      // show waiting state
      resultDisplay.textContent = 'Waiting for your pick...';
    }
  });

  socket.on('disconnect', () => {
    onlineConnected = false;
    onlineStatus.textContent = 'Disconnected';
    socket = null;
  });
}

function findMatch() {
  if (!socket) connectSocket();
  if (!socket || !socket.connected) {
    alert('Not connected to server');
    return;
  }
  socket.emit('find_match');
  inQueue = true;
  onlineStatus.textContent = 'Searching for a match...';
}

function cancelMatch() {
  if (socket && inQueue) socket.emit('cancel_match');
  inQueue = false;
  onlineStatus.textContent = 'Matchmaking stopped';
}

// Simple tab switching
tabLogin.addEventListener('click', () => switchTab('login'));
tabSignup.addEventListener('click', () => switchTab('signup'));

function switchTab(tab) {
  if (tab === 'login') {
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    authSubmit.textContent = 'Login';
  } else {
    tabSignup.classList.add('active');
    tabLogin.classList.remove('active');
    authSubmit.textContent = 'Sign up';
  }
}

authForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = authUsername.value.trim();
  const password = authPassword.value;
  if (!username || !password) return;

  const users = loadUsers();
  if (tabSignup.classList.contains('active')) {
    // signup
    if (users[username]) {
      alert('Username already exists. Choose another.');
      return;
    }
    // store password in base64 (demo only)
    users[username] = btoa(password);
    saveUsers(users);
    setCurrentUser(username);
    // initialize score for user
    const scores = loadScores();
    scores[username] = { userScore: 0, computerScore: 0 };
    saveScores(scores);
    alert('Signup successful — you are now signed in.');
  } else {
    // login
    if (!users[username] || users[username] !== btoa(password)) {
      alert('Invalid username or password.');
      return;
    }
    setCurrentUser(username);
    alert('Logged in successfully.');
  }
});

guestBtn.addEventListener('click', () => {
  setCurrentUser('Guest');
});

logoutBtn.addEventListener('click', () => {
  if (confirm('Logout?')) {
    // persist user scores when logging out
    if (currentUser && currentUser !== 'Guest') {
      const scores = loadScores();
      scores[currentUser] = { userScore, computerScore };
      saveScores(scores);
    }
    clearCurrentUser();
    // reset scores for new session
    userScore = 0;
    computerScore = 0;
    updateScore();
  }
});

// On load: restore current user if present
document.addEventListener('DOMContentLoaded', () => {
  const persisted = localStorage.getItem('rps_currentUser');
  const guestFlag = sessionStorage.getItem('rps_guest');
  if (persisted) {
    currentUser = persisted;
  } else if (guestFlag) {
    currentUser = 'Guest';
  }
  updateAuthUI();
  // wire nav buttons
  if (navLoginBtn) navLoginBtn.addEventListener('click', () => { switchTab('login'); showAuthModal(); });
  if (navSignupBtn) navSignupBtn.addEventListener('click', () => { switchTab('signup'); showAuthModal(); });
  if (navGuestBtn) navGuestBtn.addEventListener('click', () => { setCurrentUser('Guest'); });
  // wire modal close behaviors
  if (authCloseBtn) authCloseBtn.addEventListener('click', hideAuthModal);
  if (authModal) {
    authModal.addEventListener('click', (e) => {
      // clicking the backdrop (outside the card) should close modal
      if (e.target === authModal) hideAuthModal();
    });
  }
  // Escape key closes modal when open
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && authModal && authModal.style.display === 'flex') {
      hideAuthModal();
    }
  });
});

buttons.forEach(button => {
  button.addEventListener("click", () => {
    clickSound.play();
    const userChoice = button.getAttribute("data-choice");
    // if we're in an online match, send move to opponent via server
    if (currentMatch) {
      // online play
      myMove = userChoice;
      userChoiceDisplay.textContent = `You chose: ${userChoice}`;
      computerChoiceDisplay.textContent = `Opponent chose: ?`;
      resultDisplay.textContent = 'Waiting for opponent...';
      if (socket && socket.connected) {
        socket.emit('move', { room: currentMatch.room, move: userChoice });
      } else {
        alert('Lost connection to server');
      }
      animateResult();
    } else {
      // local computer play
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
    }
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
  // persist scores for signed in users
  if (currentUser && currentUser !== 'Guest') {
    const scores = loadScores();
    scores[currentUser] = { userScore, computerScore };
    saveScores(scores);
  }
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
