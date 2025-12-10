const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
require('dotenv').config();

console.log("Current working directory:", process.cwd());
console.log("API Key loaded:", process.env.GEMINI_API_KEY ? "Yes (starts with " + process.env.GEMINI_API_KEY.substring(0, 4) + ")" : "No");

const app = express();
const port = 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Database Setup
const db = new sqlite3.Database('faqs.db', (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initializeDatabase();
    }
});

function initializeDatabase() {
    db.serialize(() => {
        db.run(`CREATE TABLE IF NOT EXISTS faqs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            question TEXT,
            answer TEXT
        )`, (err) => {
            if (err) {
                console.error("Error creating table:", err.message);
            } else {
                console.log("FAQs table ready.");
                seedDatabase();
            }
        });
    });
}

function seedDatabase() {
    db.get("SELECT count(*) as count FROM faqs", (err, row) => {
        if (err) {
            console.error(err.message);
            return;
        }
        if (row.count === 0) {
            console.log("Seeding database...");
            const stmt = db.prepare("INSERT INTO faqs (question, answer) VALUES (?, ?)");
            const initialFaqs = [
                { q: "What are your hours of operation?", a: "We are open Monday to Friday, 9:00 AM to 5:00 PM EST." },
                { q: "How do I reset my password?", a: "To reset your password, click on 'Forgot Password' on the login page and follow the email instructions." },
                { q: "What is your return policy?", a: "You can return any item within 30 days of purchase for a full refund." },
                { q: "Do you offer international shipping?", a: "Yes, we ship to over 100 countries worldwide. Shipping costs vary by location." },
                { q: "How can I contact support?", a: "You can reach our support team at support@example.com or call 1-800-555-0199." }
            ];
            initialFaqs.forEach(faq => {
                stmt.run(faq.q, faq.a);
            });
            stmt.finalize();
            console.log("Database seeded.");
        }
    });
}

// Routes
app.get('/', (req, res) => {
    res.send('Smart Chatbot Backend is running');
});

// RAG Endpoint
app.post('/api/chat', async (req, res) => {
    const userQuery = req.body.userQuery;

    if (!userQuery) {
        return res.status(400).json({ error: 'userQuery is required' });
    }

    console.log(`Received query: ${userQuery}`);

    // Step 1: Retrieval
    // Basic keyword search simulation
    const keywords = userQuery.split(' ').filter(word => word.length > 3); // simplistic filter
    let sql = "SELECT * FROM faqs WHERE ";
    let params = [];

    if (keywords.length > 0) {
        const conditions = keywords.map(() => "(question LIKE ? OR answer LIKE ?)").join(' OR ');
        sql += conditions;
        keywords.forEach(k => {
            params.push(`%${k}%`, `%${k}%`);
        });
    } else {
        // Fallback if no keywords found/short query
        sql += "question LIKE ? OR answer LIKE ?";
        params.push(`%${userQuery}%`, `%${userQuery}%`);
    }

    sql += " LIMIT 3";

    db.all(sql, params, async (err, rows) => {
        if (err) {
            console.error(err.message);
            return res.status(500).json({ error: 'Database error' });
        }

        const context = rows.map(row => `Q: ${row.question}\nA: ${row.answer}`).join('\n\n');
        console.log(`Retrieved ${rows.length} context items.`);

        // Step 2: Augmentation
        const prompt = `You are a helpful customer support chatbot. Your answers MUST be based ONLY on the provided context. If the context does not contain the answer, state clearly that you cannot find the relevant information.

CONTEXT:
---
${context || "No relevant context found."}
---

CUSTOMER QUERY: ${userQuery}`;

        // Step 3: Generation (Call Gemini API using SDK with fallback to mock mode)
        try {
            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey) {
                return res.json({
                    response: "I'm sorry, I cannot answer right now because my brain (API Key) is missing. But I found this context:\n" + context
                });
            }

            const { GoogleGenerativeAI } = require("@google/generative-ai");
            const genAI = new GoogleGenerativeAI(apiKey);

            // Try models in order of preference
            const modelsToTry = [
                "gemini-1.5-flash-latest",
                "gemini-1.5-flash",
                "gemini-1.5-pro-latest",
                "gemini-1.5-pro",
                "gemini-pro",
                "gemini-1.0-pro"
            ];

            let lastError = null;

            for (const modelName of modelsToTry) {
                try {
                    console.log(`Trying model: ${modelName}`);
                    const model = genAI.getGenerativeModel({ model: modelName });
                    const result = await model.generateContent(prompt);
                    const response = await result.response;
                    const text = response.text();

                    console.log(`✅ Success with model: ${modelName}`);
                    return res.json({ response: text });
                } catch (error) {
                    console.log(`❌ ${modelName} failed: ${error.message}`);
                    lastError = error;
                    continue; // Try next model
                }
            }

            // MOCK MODE: If all models failed, return formatted context
            console.log("⚠️ All Gemini models failed. Using MOCK MODE.");
            console.log("This may be due to regional restrictions or API quota issues.");

            if (context) {
                const mockResponse = `Based on our FAQ database, here's what I found:\n\n${context}\n\n---\n[Note: This is a mock response. The Gemini API is currently unavailable. The RAG retrieval system is working correctly - it found ${rows.length} relevant FAQ(s) for your query.]`;
                return res.json({ response: mockResponse });
            } else {
                return res.json({
                    response: "I couldn't find any relevant information in our FAQ database for your query. Please try rephrasing your question or contact support directly."
                });
            }

        } catch (apiError) {
            console.error("Gemini API Error:", apiError.message || apiError);

            // Fallback to mock mode on any error
            if (context) {
                const mockResponse = `Based on our FAQ database:\n\n${context}\n\n---\n[Mock Mode: Gemini API unavailable]`;
                return res.json({ response: mockResponse });
            }

            res.status(500).json({
                error: 'Failed to communicate with LLM. Using mock mode.',
                details: apiError.message
            });
        }
    });

});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
