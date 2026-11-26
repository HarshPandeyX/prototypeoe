const EXAM_ID = 1;

let questions = [];
let currentQuestion = 0;
let timeLeft = 600;
let timerInterval = null;
let examStarted = false;
let submitted = false;

const navigation = document.getElementById("navigation");
const timer = document.getElementById("timer");
const examForm = document.getElementById("examForm");

const startBtn = document.getElementById("startBtn");
const previousBtn = document.getElementById("previousBtn");
const nextBtn = document.getElementById("nextBtn");
const submitBtn = document.getElementById("submitBtn");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

// Load questions from database
async function loadQuestions() {
    try {
        startBtn.disabled = true;
        startBtn.textContent = "Loading Questions...";

        const response = await fetch(`/api/exams/${EXAM_ID}/questions`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Questions could not load");
        }

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error("No questions available");
        }

        questions = data;

        startBtn.disabled = false;
        startBtn.textContent = "Start Examination";

    } catch (error) {
        console.error(error);
        startBtn.textContent = "Questions Loading Failed";
        alert(error.message);
    }
}

// Create question cards
function createQuestionCards() {
    examForm.innerHTML = "";

    questions.forEach((question, index) => {
        const card = document.createElement("div");
        card.className = "question-card";

        card.innerHTML = `
            <h3>Question ${index + 1}</h3>
            <p>${escapeHTML(question.question_text)}</p>

            <label class="option" style="display:flex; align-items:center; justify-content:flex-start; flex-direction:row; gap:10px;">
                <input type="radio" name="q${index + 1}" value="a" style="margin:0; flex-shrink:0;">
                <span>A. ${escapeHTML(question.option_a)}</span>
            </label>

            <label class="option" style="display:flex; align-items:center; justify-content:flex-start; flex-direction:row; gap:10px;">
                <input type="radio" name="q${index + 1}" value="b" style="margin:0; flex-shrink:0;">
                <span>B. ${escapeHTML(question.option_b)}</span>
            </label>

            <label class="option" style="display:flex; align-items:center; justify-content:flex-start; flex-direction:row; gap:10px;">
                <input type="radio" name="q${index + 1}" value="c" style="margin:0; flex-shrink:0;">
                <span>C. ${escapeHTML(question.option_c)}</span>
            </label>

            <label class="option" style="display:flex; align-items:center; justify-content:flex-start; flex-direction:row; gap:10px;">
                <input type="radio" name="q${index + 1}" value="d" style="margin:0; flex-shrink:0;">
                <span>D. ${escapeHTML(question.option_d)}</span>
            </label>
        `;

        examForm.appendChild(card);
    });
}

// Navigation buttons
function createNavigation() {
    navigation.innerHTML = "";

    questions.forEach((question, index) => {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = index + 1;
        button.className = "nav-number";

        button.addEventListener("click", () => {
            showQuestion(index);
        });

        navigation.appendChild(button);
    });
}

// Update navigation and progress
function updateNavigation() {
    document.querySelectorAll(".nav-number").forEach((button, index) => {
        const selected = examForm.querySelector(
            `input[name="q${index + 1}"]:checked`
        );

        button.classList.toggle("answered", !!selected);
        button.classList.toggle("active", index === currentQuestion);
    });

    const answered = examForm.querySelectorAll(
        'input[type="radio"]:checked'
    ).length;

    document.getElementById("progressBar").style.width =
        (answered / questions.length * 100) + "%";

    document.getElementById("questionCount").textContent =
        `Question ${currentQuestion + 1} of ${questions.length}`;
}

// Show question
function showQuestion(index) {
    if (index < 0 || index >= questions.length) return;

    currentQuestion = index;

    document.querySelectorAll(".question-card").forEach((card, i) => {
        card.classList.toggle("active", i === index);
    });

    previousBtn.disabled = index === 0;
    nextBtn.disabled = index === questions.length - 1;

    updateNavigation();
}

// Timer
function updateTimer() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;

    timer.textContent =
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");
}

// Start examination
startBtn.addEventListener("click", async function() {
    if (examStarted || submitted) return;

    if (questions.length === 0) {
        await loadQuestions();
        if (questions.length === 0) return;
    }

    examStarted = true;

    startBtn.style.display = "none";
    document.getElementById("examArea").style.display = "block";

    createQuestionCards();
    createNavigation();
    showQuestion(0);
    updateTimer();

    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimer();

        if (timeLeft <= 0) {
            submitResult(true);
        }
    }, 1000);
});

// Previous
previousBtn.addEventListener("click", () => {
    showQuestion(currentQuestion - 1);
});

// Next
nextBtn.addEventListener("click", () => {
    showQuestion(currentQuestion + 1);
});

// Update answers
examForm.addEventListener("change", updateNavigation);

// Submit
submitBtn.addEventListener("click", () => {
    submitResult(false);
});

// Submit result
async function submitResult(autoSubmit) {
    if (!examStarted || submitted) return;

    const selectedCount = examForm.querySelectorAll(
        'input[type="radio"]:checked'
    ).length;

    if (!autoSubmit && selectedCount < questions.length) {
        const confirmSubmit = confirm(
            `You answered ${selectedCount} out of ${questions.length} questions. Submit anyway?`
        );

        if (!confirmSubmit) return;

    } else if (!autoSubmit) {
        if (!confirm("Are you sure you want to submit your examination?")) {
            return;
        }
    }

    submitted = true;
    examStarted = false;

    clearInterval(timerInterval);
    submitBtn.disabled = true;

    let score = 0;

    questions.forEach((question, index) => {
        const selected = examForm.querySelector(
            `input[name="q${index + 1}"]:checked`
        );

        if (
            selected &&
            selected.value.trim().toLowerCase() ===
String(question.correct_answer).trim().toLowerCase()
        ) {
            score++;
        }
    });

    const total = questions.length;
    const percentage = Math.round((score / total) * 100);
    const wrong = selectedCount - score;
    const unanswered = total - selectedCount;

    document.getElementById("examArea").style.display = "none";
    timer.style.display = "none";
    document.getElementById("resultSection").style.display = "block";

    document.getElementById("finalScore").textContent =
        `${score} / ${total}`;

    document.getElementById("percentage").textContent =
        `${percentage}%`;

    document.getElementById("status").textContent =
        percentage >= 40
            ? "Congratulations! PASS"
            : "Keep Practicing! FAIL";

    document.getElementById("answerSummary").textContent =
        `Correct: ${score} | Incorrect: ${wrong} | Unanswered: ${unanswered}`;

    const studentId = localStorage.getItem("studentId");

    if (!studentId) {
        document.getElementById("answerSummary").textContent +=
            " | Login information missing. Result not saved.";
        return;
    }

    try {
        const response = await fetch("/save-result", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                student_id: Number(studentId),
                exam_id: EXAM_ID,
                total_questions: total,
                correct_answers: score
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Result saving failed");
        }

        document.getElementById("answerSummary").textContent +=
            " | Result saved successfully!";

    } catch (error) {
        console.error(error);

        document.getElementById("answerSummary").textContent +=
            " | Result could not be saved.";
    }
}

// Load questions on page open
loadQuestions();