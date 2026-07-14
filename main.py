import os
import requests
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

app = Flask(__name__)
CORS(app)

# Serve frontend files
@app.route('/')
def index():
    return send_file('index.html')

@app.route('/app.js')
def app_js():
    return send_file('app.js')

@app.route('/style.css')
def style_css():
    return send_file('style.css')

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

@app.route('/api/chat', methods=['POST'])
def chat():
    if not GEMINI_API_KEY:
        return jsonify({"error": "Gemini API key is not configured in the backend."}), 500

    data = request.json
    if not data:
        return jsonify({"error": "Invalid request. JSON body is required."}), 400

    model = data.get("model", "gemini-2.5-flash")
    contents = data.get("contents", [])
    system_instruction = data.get("system_instruction")
    generation_config = data.get("generationConfig", {
        "temperature": 0.9,
        "topK": 40,
        "topP": 0.95,
        "maxOutputTokens": 8192,
    })

    # Build Gemini API request
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
    
    payload = {
        "contents": contents,
        "generationConfig": generation_config
    }
    
    if system_instruction:
        payload["system_instruction"] = system_instruction

    headers = {
        "Content-Type": "application/json"
    }

    try:
        response = requests.post(url, json=payload, headers=headers)
        response.raise_for_status()
        return jsonify(response.json())
    except requests.exceptions.RequestException as e:
        error_msg = str(e)
        if e.response is not None:
            try:
                error_data = e.response.json()
                error_msg = error_data.get('error', {}).get('message', error_msg)
            except ValueError:
                error_msg = e.response.text
        return jsonify({"error": f"Gemini API Error: {error_msg}"}), 500

if __name__ == '__main__':
    print("Starting server on port 3000...")
    app.run(host='0.0.0.0', port=3000, debug=True)
