# Smart Customer Support Chatbot

A full-stack RAG (Retrieval-Augmented Generation) chatbot built with React, Node.js, SQLite, and Google Gemini API.

## Features

- **RAG Architecture**: Retrieves relevant context from FAQ database before generating responses
- **Real-time Chat Interface**: Modern React UI with Tailwind CSS
- **SQLite Database**: Stores FAQ knowledge base
- **Mock Mode Fallback**: Works even when Gemini API is unavailable

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, Axios
- **Backend**: Node.js, Express, SQLite3
- **LLM**: Google Gemini API (with mock mode fallback)

## Setup Instructions

### Prerequisites
- Node.js installed
- Gemini API Key (optional - works in mock mode without it)

### Backend Setup
```bash
cd backend
npm install
```

Create a `.env` file in the `backend` directory:
```
GEMINI_API_KEY="your-api-key-here"
```

Start the backend server:
```bash
node server.js
```

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

Open your browser at `http://localhost:5173`

## How It Works

1. **Retrieval**: User query searches SQLite FAQ database using keyword matching
2. **Augmentation**: Retrieved context is combined with user query into a prompt
3. **Generation**: Gemini API generates a response (or mock mode returns formatted context)

## Project Structure

```
smart-chatbot/
├── backend/
│   ├── server.js          # Express server with RAG logic
│   ├── faqs.db            # SQLite database (auto-created)
│   ├── .env               # API key (create this)
│   └── package.json
└── frontend/
    ├── src/
    │   ├── App.jsx        # Main chat component
    │   ├── main.jsx
    │   └── index.css
    └── package.json
```

## Note

If Gemini API is unavailable in your region, the chatbot automatically switches to mock mode, returning the retrieved FAQ context directly. This demonstrates the RAG retrieval system is working correctly.
