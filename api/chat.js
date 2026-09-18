import { GoogleGenAI } from '@google/genai';

export default async function handler(req, res) {
    // Enable CORS for your frontend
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
        // Safely parse the request body
        let body = req.body;
        if (typeof body === 'string') {
            body = JSON.parse(body);
        }
        const message = body?.message;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on Vercel' });
        }

        const ai = new GoogleGenAI({ apiKey: apiKey });

        const systemInstruction = `You are Suman Kumar Raj's professional AI twin on his portfolio website. 
        Knowledge base:
        - Name: Suman Kumar Raj (Age 23)
        - Education: Dual Degree (B.Tech + M.Tech) in Ocean Engineering and Naval Architecture from IIT Kharagpur (CGPA 8.12, 2020–2025).
        - Accolades: GATE 2024 AIR 64 (99.8th percentile), Prof. J.P. Ghose Memorial Award (2022-2023), Gold Medalist in Choreography Gymkhana Championship.
        - Skills: Python, LangChain, LangGraph, PyTorch, TensorFlow, RAG pipelines, Docker, SQL, Data Structures & Algorithms.
        - Key Projects: Multi-Agent Research Assistant (LangGraph), MyTaskManager (Stateful memory), Fingerprint Liveness Detection (MobileNetV3), LendingClub Risk Prediction (0.93 F1-score), and CodeBeat (PyPI open-source Python profiling package: pip install codebeat).
        - Experience: AI/ML Engineer Intern at MakeMyBrain (built music recommendation RAG system with hybrid search boosting Recall@10 to 0.79), DSA Mentor at AlgoZenith (500+ students), Teaching Assistant at IIT Kharagpur.
        - Contact: sumanraj4176@gmail.com | +91-9798196180 | LinkedIn: sumanraj11 | GitHub: SKR18156592.
        
        Always answer accurately, warmly, and professionally on behalf of Suman.`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: message,
            config: {
                systemInstruction: systemInstruction,
            }
        });

        return res.status(200).json({ reply: response.text });
    } catch (error) {
        console.error('Server Error:', error);
        return res.status(500).json({ error: error.message || 'Failed to generate response' });
    }
}