/**
 * ============================================
 * QUIZ CLASS
 * ============================================
 *
 * Manages the entire quiz game state: player/config info, the fetched
 * question set, score tracking, and persisted high scores.
 */

// Human-readable messages for every Open Trivia DB response_code.
// 0 = success is handled separately; these cover the failure cases.
const RESPONSE_CODE_MESSAGES = {
  1: "Not enough questions exist for that category/difficulty/amount combination. Try a different selection.",
  2: "Invalid request. Please check your selections and try again.",
  3: "Session token not found. Please try again.",
  4: "Session token has returned all possible questions. Please try again.",
  5: "Too many requests — please wait a few seconds and try again.",
};

export default class Quiz {
  constructor(category, difficulty, numberOfQuestions, playerName) {
    this.category = category;
    this.difficulty = difficulty;
    this.numberOfQuestions = numberOfQuestions;
    this.playerName = playerName;

    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;
  }

  /**
   * Build the Open Trivia DB API URL from the current config.
   * type=multiple is forced so every question has 4 answers, matching
   * the fixed 4-button answer grid in the UI.
   */
  buildApiUrl() {
    const params = new URLSearchParams();
    params.set("amount", this.numberOfQuestions);
    if (this.category) params.set("category", this.category);
    if (this.difficulty) params.set("difficulty", this.difficulty);
    params.set("type", "multiple");
    return `https://opentdb.com/api.php?${params.toString()}`;
  }

  /**
   * Fetch questions from the API, validate the response, and store them.
   * Throws a descriptive Error for network failures, bad HTTP status,
   * non-zero response_code, or an empty/malformed results array.
   */
  async getQuestions() {
    const url = this.buildApiUrl();

    let response;
    try {
      response = await fetch(url);
    } catch (networkError) {
      throw new Error(
        "Unable to reach the trivia server. Check your connection and try again."
      );
    }

    if (!response.ok) {
      throw new Error(
        `Trivia server returned an error (status ${response.status}). Please try again.`
      );
    }

    const data = await response.json();

    if (data.response_code !== 0) {
      throw new Error(
        RESPONSE_CODE_MESSAGES[data.response_code] ||
          "Could not load questions. Please try again."
      );
    }

    if (!Array.isArray(data.results) || data.results.length === 0) {
      throw new Error("No questions were returned. Please try again.");
    }

    this.questions = data.results;
    return this.questions;
  }

  incrementScore() {
    this.score += 1;
  }

  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0 || this.currentQuestionIndex >= this.questions.length) {
      return null;
    }
    return this.questions[this.currentQuestionIndex];
  }

  /**
   * Advance to the next question.
   * @returns {boolean} true if there is another question, false if the quiz is done.
   */
  nextQuestion() {
    this.currentQuestionIndex += 1;
    return !this.isComplete();
  }

  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }

  getScorePercentage() {
    if (!this.numberOfQuestions) return 0;
    return Math.round((this.score / this.numberOfQuestions) * 100);
  }

  saveHighScore() {
    const highScores = this.getHighScores();

    highScores.push({
      name: this.playerName,
      score: this.score,
      total: this.numberOfQuestions,
      percentage: this.getScorePercentage(),
      difficulty: this.difficulty,
      date: new Date().toISOString(),
    });

    highScores.sort((a, b) => b.percentage - a.percentage);
    const top10 = highScores.slice(0, 10);

    try {
      localStorage.setItem("quizHighScores", JSON.stringify(top10));
    } catch (storageError) {
      // localStorage may be unavailable (private browsing, quota, etc.) —
      // fail silently rather than breaking the results screen.
    }
  }

  getHighScores() {
    try {
      const raw = localStorage.getItem("quizHighScores");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (parseError) {
      return [];
    }
  }

  isHighScore() {
    const highScores = this.getHighScores();
    if (highScores.length < 10) return true;

    const sorted = [...highScores].sort((a, b) => b.percentage - a.percentage);
    const lowest = sorted[sorted.length - 1];
    return this.getScorePercentage() > lowest.percentage;
  }

  /**
   * Build the results screen HTML. Saves the score first (if it qualifies)
   * so the leaderboard below reflects the just-finished game.
   */
  endQuiz() {
    const percentage = this.getScorePercentage();
    const qualifies = this.isHighScore();

    if (qualifies) {
      this.saveHighScore();
    }

    const highScores = this.getHighScores();

    const rankClass = (i) => (i === 0 ? "gold" : i === 1 ? "silver" : i === 2 ? "bronze" : "");

    const leaderboardItems = highScores
      .map(
        (entry, i) => `
          <li class="leaderboard-item ${rankClass(i)}">
            <span class="leaderboard-rank">#${i + 1}</span>
            <span class="leaderboard-name">${escapeHtml(entry.name)}</span>
            <span class="leaderboard-score">${entry.percentage}%</span>
          </li>`
      )
      .join("");

    return `
      <div class="game-card results-card" role="status">
        <h2 class="results-title">Quiz Complete!</h2>
        <p class="results-score-display">${this.score}/${this.numberOfQuestions}</p>
        <p class="results-percentage">${percentage}% Accuracy</p>

        ${
          qualifies
            ? `<div class="new-record-badge">
                <i class="fa-solid fa-star"></i> New High Score!
              </div>`
            : ""
        }

        <div class="leaderboard">
          <h4 class="leaderboard-title">
            <i class="fa-solid fa-trophy"></i> Leaderboard
          </h4>
          <ul class="leaderboard-list">
            ${leaderboardItems || `<li class="leaderboard-item">No high scores yet</li>`}
          </ul>
        </div>

        <div class="action-buttons">
          <button type="button" class="btn-restart">
            <i class="fa-solid fa-rotate-right"></i> Play Again
          </button>
        </div>
      </div>
    `;
  }
}

// Small helper so a player's name can't inject markup into the leaderboard.
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}