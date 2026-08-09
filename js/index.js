/**
 * ============================================
 * MAIN ENTRY POINT (index.js)
 * ============================================
 *
 * Wires the setup form to the Quiz/Question classes and manages the
 * loading / error / reset states between screens.
 */

import Quiz from "./quiz.js";
import Question from "./question.js";

// ============================================
// DOM Element References
// ============================================
const quizOptionsForm = document.getElementById("quizOptions");
const playerNameInput = document.getElementById("playerName");
const categoryInput = document.getElementById("categoryMenu");
const difficultyOptions = document.getElementById("difficultyOptions");
const questionsNumber = document.getElementById("questionsNumber");
const startQuizBtn = document.getElementById("startQuiz");
const questionsContainer = document.querySelector(".questions-container");

const MIN_QUESTIONS = 1;
const MAX_QUESTIONS = 50;
const DEFAULT_QUESTIONS = 10;

let currentQuiz = null;

// ============================================
// Loading state
// ============================================
function showLoading() {
  questionsContainer.innerHTML = `
    <div class="loading-overlay" role="status">
      <div class="loading-spinner"></div>
      <p class="loading-text">Loading Questions...</p>
    </div>
  `;
}

function hideLoading() {
  const overlay = questionsContainer.querySelector(".loading-overlay");
  overlay?.remove();
}

// ============================================
// Error state
// ============================================
function showError(message) {
  questionsContainer.innerHTML = `
    <div class="game-card error-card" role="alert">
      <div class="error-icon">
        <i class="fa-solid fa-triangle-exclamation"></i>
      </div>
      <h3 class="error-title">Oops! Something went wrong</h3>
      <p class="error-message">${escapeHtml(message)}</p>
      <button type="button" class="btn-play retry-btn">
        <i class="fa-solid fa-rotate-right"></i> Try Again
      </button>
    </div>
  `;

  const retryBtn = questionsContainer.querySelector(".retry-btn");
  retryBtn?.addEventListener("click", resetToStart);
}

// ============================================
// Form validation
// ============================================
function validateForm() {
  const rawValue = questionsNumber.value;

  if (rawValue === "" || rawValue === null) {
    return { isValid: false, error: "Please enter the number of questions." };
  }

  const value = Number(rawValue);

  if (Number.isNaN(value)) {
    return { isValid: false, error: "Please enter a valid number of questions." };
  }

  if (value < MIN_QUESTIONS) {
    return { isValid: false, error: `Please enter at least ${MIN_QUESTIONS} question.` };
  }

  if (value > MAX_QUESTIONS) {
    return { isValid: false, error: `Please enter ${MAX_QUESTIONS} questions or fewer.` };
  }

  return { isValid: true, error: null };
}

function showFormError(message) {
  const existing = quizOptionsForm.querySelector(".form-error");
  existing?.remove();

  const errorEl = document.createElement("div");
  errorEl.className = "form-error";
  errorEl.setAttribute("role", "alert");
  errorEl.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${escapeHtml(message)}`;

  quizOptionsForm.insertBefore(errorEl, startQuizBtn);

  setTimeout(() => {
    errorEl.style.transition = "opacity 0.3s ease";
    errorEl.style.opacity = "0";
    setTimeout(() => errorEl.remove(), 300);
  }, 3000);
}

// ============================================
// Reset to start screen
// ============================================
function resetCustomSelect(selectId, hiddenInput, defaultValue) {
  const select = document.getElementById(selectId);
  if (!select) return;

  const defaultOption = select.querySelector(`.custom-select-option[data-value="${defaultValue}"]`);
  if (!defaultOption) return;

  const trigger = select.querySelector(".custom-select-trigger");
  const textSpan = trigger.querySelector(".custom-select-text");
  const iconSpan = trigger.querySelector(".custom-select-icon");
  const icon = defaultOption.querySelector("i")?.outerHTML || "";

  select.dataset.value = defaultValue;
  hiddenInput.value = defaultValue;
  textSpan.textContent = defaultOption.textContent.trim();
  iconSpan.innerHTML = icon;
  select.classList.remove("open");

  select.querySelectorAll(".custom-select-option").forEach((option) => {
    option.classList.toggle("selected", option === defaultOption);
  });
}

function resetToStart() {
  questionsContainer.innerHTML = "";

  playerNameInput.value = "";
  questionsNumber.value = DEFAULT_QUESTIONS;
  resetCustomSelect("categorySelect", categoryInput, "");
  resetCustomSelect("difficultySelect", difficultyOptions, "easy");

  quizOptionsForm.classList.remove("hidden");
  currentQuiz = null;
}

// ============================================
// Start the quiz
// ============================================
async function startQuiz() {
  const { isValid, error } = validateForm();
  if (!isValid) {
    showFormError(error);
    return;
  }

  const playerName = playerNameInput.value.trim() || "Player";
  const category = categoryInput.value;
  const difficulty = difficultyOptions.value;
  const numberOfQuestions = Number(questionsNumber.value);

  currentQuiz = new Quiz(category, difficulty, numberOfQuestions, playerName);

  quizOptionsForm.classList.add("hidden");
  showLoading();

  try {
    await currentQuiz.getQuestions();
    hideLoading();

    if (!currentQuiz.questions.length) {
      throw new Error("No questions were returned. Please try again.");
    }

    const firstQuestion = new Question(currentQuiz, questionsContainer, resetToStart);
    firstQuestion.displayQuestion();
  } catch (err) {
    hideLoading();
    showError(err.message || "Failed to load questions. Please try again.");
  }
}

// ============================================
// Event Listeners
// ============================================
startQuizBtn.addEventListener("click", startQuiz);

questionsNumber.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    startQuiz();
  }
});

// ============================================
// Helpers
// ============================================
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}