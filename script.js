const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name: username,
                password: password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || "Invalid name or password");
            return;
        }

        localStorage.setItem(
            "studentId",
            data.student.id
        );

        localStorage.setItem(
            "studentName",
            data.student.name
        );

        document.getElementById("loginSection").style.display = "none";
        document.getElementById("examSection").style.display = "block";

        document.getElementById("welcomeName").textContent =
            "Welcome, " + data.student.name + "!";

    } catch (error) {
        alert("Server connection failed!");
        console.error(error);
    }
});

function startExam() {
    window.location.href = "exam.html";
}

function logout() {
    localStorage.removeItem("studentId");
    localStorage.removeItem("studentName");

    document.getElementById("examSection").style.display = "none";
    document.getElementById("loginSection").style.display = "block";

    document.getElementById("loginForm").reset();

    alert("Logged out successfully!");
}
// Keep student logged in when returning to dashboard
window.addEventListener("DOMContentLoaded", function() {
    const studentId = localStorage.getItem("studentId");
    const studentName = localStorage.getItem("studentName");

    if (studentId && studentName) {
        document.getElementById("loginSection").style.display = "none";
        document.getElementById("examSection").style.display = "block";

        document.getElementById("welcomeName").textContent =
            "Welcome, " + studentName + "!";
    }
});