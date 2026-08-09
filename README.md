# QuizMaster 🧠

A responsive trivia quiz web app built with vanilla JavaScript, HTML5, and CSS3. Questions are pulled live from the [Open Trivia Database](https://opentdb.com/) API, with a full game loop: setup form → timed questions → results & leaderboard.

**🔗 Live demo:** [contactahmedwael-hub.github.io/QUIZ-APP-WEB](https://contactahmedwael-hub.github.io/QUIZ-APP-WEB/)

## Features

- **Customizable rounds** — pick a category, difficulty (easy/medium/hard), and number of questions (1–50)
- **Live trivia data** — questions fetched from the Open Trivia DB API on every play
- **30-second timer per question** with a visual warning state as time runs low
- **Keyboard support** — answer with clicks or the `1`–`4` keys
- **Sound feedback** — a short tone plays on correct and incorrect answers
- **Score & leaderboard** — top 10 high scores saved locally and shown on the results screen
- **Loading, error, and empty-state handling** — covers failed requests, invalid API responses, and form validation
- **Accessible** — semantic markup, `aria-label`s, focus management between screens, and `role="alert"`/`role="status"` for dynamic content
- **Fully responsive** — works across mobile, tablet, and desktop

## Tech stack

- HTML5 / CSS3 (no framework — custom-built UI components)
- Vanilla JavaScript (ES modules, no build step)
- [Open Trivia Database API](https://opentdb.com/api_config.php) for quiz content
- [Font Awesome](https://fontawesome.com/) for icons

## Project structure

```
quizmaster/
├── index.html          # App shell + setup form
├── CSS/
│   └── style.css       # All styling
└── js/
    ├── index.js         # Entry point: form handling, loading/error states
    ├── quiz.js           # Quiz class: game state, API calls, scoring, high scores
    ├── question.js        # Question class: rendering, timer, answer checking, sounds
    └── ui-controls.js  # Custom select dropdowns & number stepper
```

## Getting started

Because `index.js` is loaded as an ES module, the app needs to be served over `http(s)://` rather than opened directly as a `file://` path (browsers block module imports from the filesystem).

1. Clone the repo:
   ```bash
   git clone https://github.com/<your-username>/quizmaster.git
   cd quizmaster
   ```
2. Serve it locally — any static server works, for example:
   ```bash
   npx serve .
   ```
   or, with Python:
   ```bash
   python3 -m http.server
   ```
3. Open the printed local URL in your browser.

No build step, no dependencies to install.

## How it works

1. Fill out the setup form (name, category, difficulty, question count) and click **Start Game**.
2. The app fetches questions from the Open Trivia DB API, decodes their HTML entities, and shuffles the answer order.
3. Each question has a 30-second timer. Answer by clicking a choice or pressing `1`–`4`.
4. After each answer, the correct choice is revealed and the game advances automatically.
5. At the end, your score and accuracy are shown alongside a leaderboard of your top 10 local high scores.

## Credits

Trivia questions provided by the [Open Trivia Database](https://opentdb.com/).
