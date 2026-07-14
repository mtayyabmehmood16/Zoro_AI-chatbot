/**
 * ZORO_AI – AI Chatbot with Session Memory
 * 
 * Architecture:
 *  - conversationHistory: Array<{role, parts}> — the in-memory store.
 *    Every user message and model response is appended here before
 *    each API call, giving the model full conversation context.
 *  - sendMessage(): the core function that builds the full history
 *    payload, POSTs to Gemini, streams the response, and appends both
 *    the user turn and the model turn to conversationHistory.
 */

'use strict';

// ─── State ─────────────────────────────────────────────────────────────────

let apiKey             = '';
let selectedModel      = 'gemini-2.5-flash';
let systemPrompt       = '';
let conversationHistory = [];   // ← IN-MEMORY HISTORY ARRAY
let isLoading          = false;
let sessionStartTime   = Date.now();
let sessionTimerHandle = null;
let sidebarOpen        = true;

// ─── DOM refs ──────────────────────────────────────────────────────────────

const messagesContainer   = document.getElementById('messages-container');
const welcomeBanner       = document.getElementById('welcome-banner');
const typingIndicator     = document.getElementById('typing-indicator');
const userInput           = document.getElementById('user-input');
const sendBtn             = document.getElementById('send-btn');
const charCount           = document.getElementById('char-count');

const sessionTimeEl       = document.getElementById('session-time');
const msgCountEl          = document.getElementById('msg-count');
const modelLabelEl        = document.getElementById('model-label');
const headerModelName     = document.getElementById('header-model-name');
const memoryTimeline      = document.getElementById('memory-timeline');

const sidebarToggleBtn    = document.getElementById('sidebar-toggle');
const sidebar             = document.getElementById('sidebar');
const newChatBtn          = document.getElementById('new-chat-btn');
const clearChatBtn        = document.getElementById('clear-chat-btn');
const exportBtn           = document.getElementById('export-btn');
const statusDot           = document.getElementById('status-dot');
const toast               = document.getElementById('toast');

// ─── Initialization ────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const modelShort = "The AI chatbot ";
  modelLabelEl.textContent    = `Model: ${modelShort}`;
  headerModelName.textContent = modelShort;

  startSessionTimer();
  userInput.focus();
});

// ─── Session timer ─────────────────────────────────────────────────────────

function startSessionTimer() {
  sessionStartTime = Date.now();
  clearInterval(sessionTimerHandle);
  sessionTimerHandle = setInterval(() => {
    const secs  = Math.floor((Date.now() - sessionStartTime) / 1000);
    const m     = Math.floor(secs / 60);
    const s     = secs % 60;
    sessionTimeEl.textContent = `Session: ${m > 0 ? m + 'm ' : ''}${s}s`;
  }, 1000);
}

// ─── Input handlers ────────────────────────────────────────────────────────

userInput.addEventListener('input', () => {
  // Auto-grow textarea
  userInput.style.height = 'auto';
  userInput.style.height = Math.min(userInput.scrollHeight, 160) + 'px';

  // Char counter
  const len = userInput.value.length;
  charCount.textContent = len > 500 ? `${len}/10000` : '';

  sendBtn.disabled = userInput.value.trim().length === 0 || isLoading;
});

userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!sendBtn.disabled) sendMessage();
  }
});

sendBtn.addEventListener('click', sendMessage);

// Suggestion chips
welcomeBanner.addEventListener('click', (e) => {
  if (e.target.classList.contains('chip')) {
    userInput.value = e.target.dataset.text;
    userInput.dispatchEvent(new Event('input'));
    sendMessage();
  }
});

// ─── Core: Send Message + Maintain History ──────────────────────────────────

async function sendMessage() {
  const text = userInput.value.trim();
  if (!text || isLoading) return;

  // Clear input
  userInput.value       = '';
  userInput.style.height = 'auto';
  sendBtn.disabled       = true;
  charCount.textContent  = '';

  // Hide welcome banner on first message
  if (welcomeBanner.parentNode) welcomeBanner.remove();

  // ① Append user turn to in-memory history
  conversationHistory.push({ role: 'user', parts: [{ text }] });

  // Render user bubble
  renderMessage('user', text);

  // Show typing
  setLoading(true);

  try {
    // ② Build API request body — send FULL history for context
    const requestBody = {
      contents: conversationHistory,            // ← full history payload
      generationConfig: {
        temperature:     0.9,
        topK:            40,
        topP:            0.95,
        maxOutputTokens: 8192,
      },
    };

    // Attach system instruction if provided
    if (systemPrompt) {
      requestBody.system_instruction = {
        parts: [{ text: systemPrompt }],
      };
    }

    // Add model to body for our local server
    requestBody.model = selectedModel;

    const endpoint = `http://localhost:3000/api/chat`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const errMsg = typeof errData.error === 'string' ? errData.error : errData?.error?.message;
      throw new Error(errMsg || `HTTP ${response.status}`);
    }

    const data = await response.json();

    // Extract text
    const modelText = data?.candidates?.[0]?.content?.parts
      ?.map(p => p.text || '').join('') || '(empty response)';

    // ③ Append model turn to in-memory history — preserving context
    conversationHistory.push({ role: 'model', parts: [{ text: modelText }] });

    setLoading(false);

    // Render model response
    renderMessage('model', modelText);

    // Update sidebar memory
    updateMemoryTimeline();
    updateStats();

  } catch (err) {
    setLoading(false);
    // Remove failed user turn from history so it can be retried
    conversationHistory.pop();
    renderError(err.message);
    showToast(`Error: ${err.message}`, 4000);
  }
}

// ─── Rendering ─────────────────────────────────────────────────────────────

function renderMessage(role, text) {
  const wrapper = document.createElement('div');
  wrapper.className = `message-wrapper ${role}`;

  if (role === 'model') {
    const avatar = document.createElement('div');
    avatar.className = 'avatar ai-avatar';
    const orb = document.createElement('div');
    orb.className = 'logo-orb tiny';
    avatar.appendChild(orb);
    wrapper.appendChild(avatar);
  }

  const col = document.createElement('div');

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.innerHTML = role === 'model' ? markdownToHTML(text) : escapeHTML(text).replace(/\n/g, '<br>');

  const time = document.createElement('div');
  time.className = 'msg-time';
  time.textContent = formatTime(new Date());

  col.appendChild(bubble);
  col.appendChild(time);
  wrapper.appendChild(col);

  messagesContainer.appendChild(wrapper);
  scrollToBottom();
}

function renderError(message) {
  const wrapper = document.createElement('div');
  wrapper.className = 'message-wrapper model';

  const avatar = document.createElement('div');
  avatar.className = 'avatar ai-avatar';
  const orb = document.createElement('div');
  orb.className = 'logo-orb tiny';
  avatar.appendChild(orb);
  wrapper.appendChild(avatar);

  const col    = document.createElement('div');
  const bubble = document.createElement('div');
  bubble.className = 'bubble error-bubble';
  bubble.textContent = `⚠ ${message}`;
  col.appendChild(bubble);
  wrapper.appendChild(col);

  messagesContainer.appendChild(wrapper);
  scrollToBottom();
}

// ─── Sidebar / Memory ──────────────────────────────────────────────────────

function updateMemoryTimeline() {
  memoryTimeline.innerHTML = '';
  const last = conversationHistory.slice(-20); // Show last 20 turns
  last.forEach(turn => {
    const entry = document.createElement('div');
    entry.className = `memory-entry ${turn.role}`;
    const roleEl = document.createElement('div');
    roleEl.className = 'me-role';
    roleEl.textContent = turn.role === 'user' ? '🧑 You' : '🤖 AI';
    const textEl = document.createElement('div');
    textEl.className = 'me-text';
    textEl.textContent = turn.parts[0]?.text || '';
    entry.appendChild(roleEl);
    entry.appendChild(textEl);
    memoryTimeline.appendChild(entry);
  });
  memoryTimeline.scrollTop = memoryTimeline.scrollHeight;
}

function updateStats() {
  const turns = conversationHistory.length;
  msgCountEl.textContent = `${turns} message${turns !== 1 ? 's' : ''}`;
}

// ─── Controls ──────────────────────────────────────────────────────────────

sidebarToggleBtn.addEventListener('click', () => {
  sidebarOpen = !sidebarOpen;
  if (window.innerWidth <= 640) {
    sidebar.classList.toggle('open', sidebarOpen);
  } else {
    sidebar.classList.toggle('collapsed', !sidebarOpen);
  }
});

newChatBtn.addEventListener('click', startNewSession);
clearChatBtn.addEventListener('click', startNewSession);

function startNewSession() {
  if (isLoading) return;
  conversationHistory = [];   // ← wipe in-memory history
  messagesContainer.innerHTML = '';
  // Re-add welcome banner
  const banner = createWelcomeBanner();
  messagesContainer.appendChild(banner);
  memoryTimeline.innerHTML = '<p class="empty-state">Your conversation history will appear here.</p>';
  msgCountEl.textContent = '0 messages';
  startSessionTimer();
  showToast('New session started');
  userInput.focus();
}

function createWelcomeBanner() {
  const div = document.createElement('div');
  div.id = 'welcome-banner';
  div.className = 'welcome-banner';
  div.innerHTML = `
    <div class="welcome-orb"></div>
    <h2>How can I help you today?</h2>
    <p>I remember everything you say during this session. Ask me anything!</p>
    <div class="suggestion-chips">
      <button class="chip" data-text="Explain how large language models work">Explain LLMs</button>
      <button class="chip" data-text="Write a short poem about memory and time">Write a poem</button>
      <button class="chip" data-text="What are 5 tips for being more productive?">Productivity tips</button>
      <button class="chip" data-text="Help me brainstorm startup ideas for 2025">Startup ideas</button>
    </div>
  `;
  div.addEventListener('click', (e) => {
    if (e.target.classList.contains('chip')) {
      userInput.value = e.target.dataset.text;
      userInput.dispatchEvent(new Event('input'));
      sendMessage();
    }
  });
  return div;
}

// ─── Export ────────────────────────────────────────────────────────────────

exportBtn.addEventListener('click', exportChat);

function exportChat() {
  if (conversationHistory.length === 0) { showToast('Nothing to export yet.'); return; }
  const lines = conversationHistory.map(t => {
    const role = t.role === 'user' ? 'You' : 'ZORO_AI';
    return `[${role}]\n${t.parts[0]?.text || ''}\n`;
  });
  const blob = new Blob([lines.join('\n---\n\n')], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), {
    href: url, download: `zoro_ai-chat-${new Date().toISOString().slice(0,10)}.txt`,
  });
  a.click(); URL.revokeObjectURL(url);
  showToast('Chat exported!');
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function setLoading(val) {
  isLoading = val;
  typingIndicator.classList.toggle('hidden', !val);
  statusDot.classList.toggle('busy', val);
  sendBtn.disabled = val;
  if (val) scrollToBottom();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });
}

function formatTime(d) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHTML(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/** Minimal markdown → HTML (bold, italic, code, pre, lists, headings) */
function markdownToHTML(md) {
  let html = escapeHTML(md);

  // Fenced code blocks ```lang\ncode\n```
  html = html.replace(/```[\w]*\n?([\s\S]*?)```/g, (_, code) =>
    `<pre><code>${code.trim()}</code></pre>`
  );
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Bold **text**
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  // ### Headings
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm,  '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm,   '<h1>$1</h1>');
  // Unordered list items
  html = html.replace(/^[-*] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m}</ul>`);
  // Numbered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');
  // Paragraphs: wrap double-newline separated text
  html = html.split(/\n{2,}/).map(p =>
    /^<(pre|ul|ol|h[1-6])/.test(p.trim()) ? p : `<p>${p.replace(/\n/g,'<br>')}</p>`
  ).join('');

  return html;
}

let toastTimeout;
function showToast(msg, duration = 2500) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), duration);
}
