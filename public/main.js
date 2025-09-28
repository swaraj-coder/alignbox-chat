// main.js — simple client side logic
const socket = io();

// Simple identity for demo — in a real app you'd do proper auth
let USER_NAME = localStorage.getItem('alignbox_username');
if (!USER_NAME) {
  USER_NAME = prompt('Enter your name') || 'You';
  localStorage.setItem('alignbox_username', USER_NAME);
}

const messagesEl = document.getElementById('messages');
const inputEl = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');

// Helpers
function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Escape unsafe text
function escapeHtml(unsafe = "") {
  return unsafe
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// Append one message
function appendMessage(msg) {
  const wrapper = document.createElement('div');
  wrapper.className = 'message ' + (msg.sender === USER_NAME ? 'me' : 'other');

  // Sender
  const senderEl = document.createElement('div');
  senderEl.className = 'sender';
  senderEl.textContent = msg.sender;

  // Content
  const contentEl = document.createElement('div');
  contentEl.className = 'body';

  if (msg.type === 'file' && msg.file_url) {
    if (msg.file_type && msg.file_type.startsWith("image/")) {
      const img = document.createElement("img");
      img.src = msg.file_url;
      img.className = "chat-image";
      contentEl.appendChild(img);
    } else {
      const link = document.createElement("a");
      link.href = msg.file_url;
      link.target = "_blank";
      link.textContent = "📎 " + (msg.file_url.split("/").pop());
      contentEl.appendChild(link);
    }
  } else {
    contentEl.textContent = escapeHtml(msg.content || "");
  }

  // Time
  const timeEl = document.createElement('div');
  timeEl.className = 'time';
  timeEl.textContent = formatTime(msg.created_at);

  // Build
  wrapper.appendChild(senderEl);
  wrapper.appendChild(contentEl);
  wrapper.appendChild(timeEl);

  messagesEl.appendChild(wrapper);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// Load history
async function loadHistory() {
  try {
    const res = await fetch('/messages');
    const data = await res.json();
    messagesEl.innerHTML = '';
    data.forEach(appendMessage);
  } catch (err) {
    console.error('Could not load history', err);
  }
}

loadHistory();

// Socket: listen for new messages
socket.on('new_message', (msg) => {
  appendMessage(msg);
});

// Send message
async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text) return;
  const payload = { sender: USER_NAME, content: text, type: "text" };
  socket.emit('send_message', payload);
  inputEl.value = '';
}

sendBtn.addEventListener('click', sendMessage);
inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendMessage();
});
