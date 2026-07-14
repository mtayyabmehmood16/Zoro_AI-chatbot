# ZORO_AI

ZORO_AI is a modern, context-aware conversational AI chatbot built with an elegant, responsive web interface. Powered by Google's Gemini API, it maintains a complete memory of your active session, allowing for natural, continuous conversations. 

## ✨ Key Features

- **Session Memory:** Remembers the entire context of your current conversation for highly coherent, multi-turn AI interactions.
- **Beautiful UI/UX:** A rich, sleek aesthetic featuring dark mode glassmorphism, dynamic micro-animations, and a highly polished chat interface.
- **Responsive Layout:** Works seamlessly across desktops, tablets, and mobile devices.
- **Rich Markdown Support:** Parses AI responses properly, including code blocks, lists, and formatting.
- **Secure Architecture:** Built with a Python Flask backend that safely proxies requests to the Gemini API, keeping your API key secure.
- **Export History:** Easily download and save your chat sessions as text files.

## 🛠️ Architecture

- **Frontend:** Vanilla HTML5, CSS3, and JavaScript (`index.html`, `style.css`, `app.js`). No complex build tools or heavy frontend frameworks needed.
- **Backend:** Python with Flask (`main.py`) handling frontend serving and secure API communication.
- **AI Engine:** Google Gemini (`gemini-2.5-flash` model by default).

## 🚀 Getting Started

### Prerequisites

You will need the following installed on your machine:
- [Python 3.7+](https://www.python.org/downloads/)
- A **Google Gemini API Key**. You can get one from [Google AI Studio](https://aistudio.google.com/).

### Installation

1. **Clone or download the project** to your local machine.

2. **Install Python dependencies:**
   Open a terminal in the project directory and run:
   ```bash
   pip install flask flask-cors python-dotenv requests
   ```

3. **Configure Environment Variables:**
   Ensure you have a `.env` file in the root directory (where `main.py` is located) and add your Gemini API Key to it:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
   *(Note: Make sure not to share your `.env` file publicly!)*

## 🏃 Running ZORO_AI

1. **Start the Backend Server:**
   In your terminal, run the following command from the project root:
   ```bash
   python main.py
   ```
   You should see output indicating that the server is running on `port 3000`.

2. **Open the Application:**
   Open your preferred web browser and navigate to:
   ```text
   http://localhost:3000
   ```

3. **Start Chatting!**
   Type your prompt in the message box, and ZORO_AI will instantly reply while remembering the full context of what you've discussed so far.

---

*Built by your AI assistant for a seamless conversational experience!*
