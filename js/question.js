/**
 * QUESTION CLASS
 *
 * This handles ONE question: shows it on screen, listens for the user's
 * click or key press, runs the countdown, and then loads the next
 * question (or shows the results if this was the last one).
 */

const TIME_LIMIT_SECONDS = 30; // how many seconds the player gets per question
const TIMER_WARNING_THRESHOLD = 10; // when the timer turns orange
const POST_ANSWER_DELAY_MS = 1500; // how long we wait after an answer before moving on, so the player can see if they were right
const EXIT_ANIMATION_MS = 400; // how long the slide-out animation takes (matches the CSS)

export default class Question {
  constructor(quiz, container, onQuizEnd) {
    // save what we were given
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd;

    // grab the raw question data for whatever question we're on right now
    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;

    // the API sends text with stuff like &amp; and &quot; in it, so we clean it up here
    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    this.wrongAnswers = this.questionData.incorrect_answers.map((a) => this.decodeHtml(a));

    // put the correct answer and the wrong answers together and mix up the order
    this.allAnswers = this.shuffleAnswers();

    this.answered = false; // becomes true the moment the player picks something (or time runs out)
    this.timerInterval = null; // holds the setInterval ID so we can stop it later
    this.timeRemaining = TIME_LIMIT_SECONDS;

    // we need the SAME function reference to add AND remove the keyboard listener,
    // so we lock "this" in place here once
    this._handleKeydown = this._handleKeydown.bind(this);
  }

  // turns "&amp;" into "&", "&quot;" into a normal quote, etc.
  // trick: dump the text into a throwaway HTML element and read it back as plain text
  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc.documentElement.textContent;
  }

  // takes the correct answer + the 3 wrong ones and shuffles them into random order
  // (Fisher-Yates: walk backwards through the list, swap each spot with a random earlier spot)
  shuffleAnswers() {
    const answers = [this.correctAnswer, ...this.wrongAnswers];
    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    return answers;
  }

  // works out how far through the quiz we are, as a percentage, for the progress bar
  getProgress() {
    return Math.round(((this.index + 1) / this.quiz.numberOfQuestions) * 100);
  }

  // builds the question card HTML and drops it into the page
  displayQuestion() {
    const difficulty = this.quiz.difficulty;

    // turn each answer into a button, numbered 1-4
    const answerButtons = this.allAnswers
      .map(
        (answer, i) => `
          <button
            type="button"
            class="answer-btn"
            data-answer="${escapeAttr(answer)}"
            aria-label="Option ${i + 1}: ${escapeAttr(answer)}"
          >
            <span class="answer-key">${i + 1}</span>
            <span class="answer-text">${escapeHtml(answer)}</span>
          </button>`
      )
      .join("");

    // stitch the whole card together and put it on the page in one go
    this.container.innerHTML = `
      <div class="game-card question-card">
        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt"></i> Progress</span>
            <span class="xp-value">Question ${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
          <div class="xp-bar">
            <div class="xp-bar-fill" style="width: ${this.getProgress()}%"></div>
          </div>
        </div>

        <div class="stats-row">
          <div class="stat-badge category">
            <i class="fa-solid fa-bookmark"></i>
            <span>${escapeHtml(this.category)}</span>
          </div>
          <div class="stat-badge difficulty ${difficulty}">
            <i class="fa-solid fa-face-smile"></i>
            <span>${escapeHtml(difficulty)}</span>
          </div>
          <div class="stat-badge timer">
            <i class="fa-solid fa-stopwatch"></i>
            <span class="timer-value">${this.timeRemaining}</span>s
          </div>
          <div class="stat-badge counter">
            <i class="fa-solid fa-gamepad"></i>
            <span>${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
        </div>

        <h2 class="question-text" tabindex="-1">${escapeHtml(this.question)}</h2>

        <div class="answers-grid">
          ${answerButtons}
        </div>

        <p class="keyboard-hint">
          <i class="fa-regular fa-keyboard"></i> Press 1-4 to select
        </p>

        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>
    `;

    // now that the HTML exists in the page, hook up clicks/keys and start the clock
    this.addEventListeners();
    this.startTimer();

    // send keyboard/screen-reader focus to the question text, so it's obvious
    // a new question just loaded
    this.container.querySelector(".question-text")?.focus();
  }

  // hooks up what happens when the player clicks an answer or presses 1-4
  addEventListeners() {
    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      button.addEventListener("click", () => this.checkAnswer(button));
    });

    document.addEventListener("keydown", this._handleKeydown);
  }

  // undoes addEventListeners — stops listening for key presses
  // (we don't need to remove the button click listeners one by one because the
  // whole card gets thrown away and replaced with new HTML right after)
  removeEventListeners() {
    document.removeEventListener("keydown", this._handleKeydown);
  }

  // runs every time ANY key is pressed while this question is open
  _handleKeydown(e) {
    if (this.answered) return; // ignore key presses after the question is already answered
    const validKeys = ["1", "2", "3", "4"];
    if (!validKeys.includes(e.key)) return; // ignore anything that isn't 1, 2, 3, or 4

    const buttons = this.container.querySelectorAll(".answer-btn");
    const button = buttons[Number(e.key) - 1]; // "1" -> button 0, "2" -> button 1, etc.
    if (button) this.checkAnswer(button);
  }

  // ticks the clock down once per second
  startTimer() {
    const timerValueEl = this.container.querySelector(".timer-value");
    const timerBadgeEl = this.container.querySelector(".stat-badge.timer");

    this.timerInterval = setInterval(() => {
      this.timeRemaining -= 1;

      if (timerValueEl) timerValueEl.textContent = this.timeRemaining;
      if (timerBadgeEl) {
        // paint it orange once we're at 10 seconds or less
        timerBadgeEl.classList.toggle("warning", this.timeRemaining <= TIMER_WARNING_THRESHOLD);
      }

      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.handleTimeUp();
      }
    }, 1000);
  }

  // stops the ticking clock
  stopTimer() {
    clearInterval(this.timerInterval);
  }

  // runs once when the countdown hits 0 and the player never picked an answer
  handleTimeUp() {
    this.answered = true;
    this.removeEventListeners();

    this.highlightCorrectAnswer(); // light up the right one so they can see what it was

    // grey out the other buttons so they don't look clickable anymore
    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      if (button.dataset.answer !== this.correctAnswer) {
        button.classList.add("disabled");
      }
    });

    // show the "TIME'S UP!" banner just above the answers
    const message = document.createElement("div");
    message.className = "time-up-message";
    message.setAttribute("role", "status");
    message.innerHTML = `<i class="fa-solid fa-clock"></i> TIME'S UP!`;

    const questionCard = this.container.querySelector(".question-card");
    questionCard?.insertBefore(message, questionCard.querySelector(".answers-grid"));

    this.animateQuestion(); // wait a bit, then move to the next question
  }

  // runs when the player clicks a button or picks one with the 1-4 keys
  checkAnswer(choiceElement) {
    if (this.answered) return; // already answered — ignore a second click

    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();

    const selectedAnswer = choiceElement.dataset.answer;
    const isCorrect = selectedAnswer.toLowerCase() === this.correctAnswer.toLowerCase();

    if (isCorrect) {
      choiceElement.classList.add("correct"); // turn it green
      this.quiz.incrementScore();
      playCorrectSound();
    } else {
      choiceElement.classList.add("wrong"); // turn it red
      this.highlightCorrectAnswer(); // and show which one was actually right
      playWrongSound();
    }

    // grey out every button that isn't the one they picked and isn't the correct one
    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      if (button !== choiceElement && button.dataset.answer !== this.correctAnswer) {
        button.classList.add("disabled");
      }
    });

    this.animateQuestion();
  }

  // finds the button that matches the correct answer and marks it
  highlightCorrectAnswer() {
    const buttons = this.container.querySelectorAll(".answer-btn");
    buttons.forEach((button) => {
      if (button.dataset.answer === this.correctAnswer) {
        button.classList.add("correct-reveal");
      }
    });
  }

  // moves on to the next question, or shows the results screen if that was the last one
  getNextQuestion() {
    const hasMore = this.quiz.nextQuestion();

    if (hasMore) {
      // build the next question and show it in the same spot
      const nextQuestion = new Question(this.quiz, this.container, this.onQuizEnd);
      nextQuestion.displayQuestion();
    } else {
      // quiz is done — swap the question card for the results screen
      this.container.innerHTML = this.quiz.endQuiz();
      const restartBtn = this.container.querySelector(".btn-restart");
      restartBtn?.addEventListener("click", () => {
        if (typeof this.onQuizEnd === "function") this.onQuizEnd();
      });
      // move focus to the results title so it gets announced/seen
      this.container.querySelector(".results-title")?.setAttribute("tabindex", "-1");
      this.container.querySelector(".results-title")?.focus();
    }
  }

  // waits so the player can see the correct/wrong colors, plays the slide-out
  // animation, then loads whatever comes next
  animateQuestion(duration = EXIT_ANIMATION_MS) {
    setTimeout(() => {
      const questionCard = this.container.querySelector(".question-card");
      questionCard?.classList.add("exit"); // this class triggers the CSS slide-out

      setTimeout(() => {
        this.getNextQuestion();
      }, duration);
    }, POST_ANSWER_DELAY_MS);
  }
}

// wraps text in a throwaway div and reads it back, so any "<script>"-looking
// text from the API gets treated as plain text instead of real HTML
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// same as escapeHtml, but also handles quote marks so the text is safe to
// drop inside an HTML attribute like data-answer="..."
function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, "&quot;");
}

// one shared audio context reused for every beep, instead of making a new
// one per sound (browsers only allow a handful before they start warning)
let audioContext = null;
function getAudioContext() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
  }
  return audioContext;
}

// plays a short beep at the given pitch (frequency, in Hz) for the given
// length (duration, in seconds) — this is the same building block both
// sound effects below are made from
function playTone(frequency, duration) {
  try {
    const ctx = getAudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = frequency;

    // fade the volume out instead of stopping abruptly, so it doesn't click
    gainNode.gain.setValueAtTime(0.2, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  } catch (audioError) {
    // some browsers block audio until the user interacts with the page —
    // if a sound fails to play, just skip it rather than breaking the quiz
  }
}

// a quick cheerful two-note "ding-ding" for a correct answer
function playCorrectSound() {
  playTone(880, 0.15); // A5
  setTimeout(() => playTone(1175, 0.2), 100); // D6, right after
}

// a single low "buzz" for a wrong answer
function playWrongSound() {
  playTone(180, 0.3);
}