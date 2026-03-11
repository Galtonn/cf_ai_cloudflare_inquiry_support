const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const statusEl = document.getElementById("status");
const resetBtn = document.getElementById("resetBtn");

const SESSION_KEY = "cf-ai-session";

function getSessionId() {
  let sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, sessionId);
  }
  return sessionId;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function addMessage(role, text) {
  const bubble = document.createElement("div");
  bubble.className = `message ${role}`;
  bubble.textContent = text;
  chatLog.appendChild(bubble);
  chatLog.scrollTop = chatLog.scrollHeight;
}

async function sendMessage(message) {
  setStatus("Thinking...");
  addMessage("user", message);
  chatInput.value = "";

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        message,
        sessionId: getSessionId()
      }),
      signal: controller.signal
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      const text = await response.text();
      throw new Error(text || "Invalid server response");
    }

    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }
    addMessage("assistant", data.response);
  } catch (error) {
    const messageText = error.name === "AbortError" ? "Request timed out." : error.message;
    setStatus("Error");
    addMessage("assistant", messageText || "Something went wrong.");
  } finally {
    clearTimeout(timeoutId);
    setStatus("Ready");
  }
}

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  sendMessage(message);
});

resetBtn.addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  chatLog.innerHTML = "";
  setStatus("New session started");
});

addMessage("assistant", "Hi! Ask me anything about building on Cloudflare.");
