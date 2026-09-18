export default async function handler(req, res) {
    // Enable CORS for your portfolio frontend
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        // Safely parse the incoming request body
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
        const message = body?.message;

        if (!message) {
            return res.status(400).json({ reply: "Error: No message provided in the request." });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(500).json({ reply: "Error: GEMINI_API_KEY is missing in Vercel Environment Variables." });
        }

        // Using stable gemini-1.5-flash endpoint
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const apiRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: message }] }]
            })
        });

        const data = await apiRes.json();

        if (!apiRes.ok) {
            const errorMsg = data.error?.message || 'Unknown Gemini API error';
            return res.status(200).json({ reply: `Gemini API Error: ${errorMsg}` });
        }

        const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I couldn't generate a response.";
        return res.status(200).json({ reply });

    } catch (err) {
        // Return the exact technical error to the chat interface for easy debugging
        return res.status(200).json({ reply: `Server Crash Error: ${err.message}` });
    }
}