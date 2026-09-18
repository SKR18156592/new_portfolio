export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
        const message = body?.message;

        if (!message) {
            return res.status(400).json({ reply: "Please enter a message." });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            return res.status(200).json({ reply: "Configuration Error: GEMINI_API_KEY is missing in your Vercel Environment Variables." });
        }

        // Comprehensive knowledge base about Suman Kumar Raj
        const systemInstruction = `You are Suman Kumar Raj's professional AI twin on his portfolio website. 
        Here is your complete knowledge base about Suman:
        - Name: Suman Kumar Raj (Age 23)
        - Education: Dual Degree (B.Tech + M.Tech) in Ocean Engineering and Naval Architecture from IIT Kharagpur (CGPA 8.12, 2020–2025).
        - Accolades: GATE 2024 AIR 64 (99.8th percentile nationwide), Prof. J.P. Ghose Memorial Award (2022–2023), Gold Medalist in Choreography Gymkhana Championship.
        - Technical Skills: Python (Expert), SQL, LangChain, LangGraph, PyTorch, TensorFlow & Keras, Scikit-learn, RAG pipelines, Docker, Git & GitHub, Data Structures & Algorithms, OOPs, DBMS.
        - Key Projects: 
          1. Multi-Agent Research Assistant (LangGraph, multi-agent workflow, Tavily search).
          2. MyTaskManager (Stateful task-management AI agent in LangGraph with structured long-term memory using Pydantic).
          3. Fingerprint Liveness Detection (PAD biometric verification pipeline using MobileNetV3-Small transfer learning).
          4. LendingClub Risk Prediction (Deep neural network on 396K+ loan records, achieving 0.93 F1-score).
          5. CodeBeat (Open-source Python profiling package published on PyPI: pip install codebeat).
        - Experience: 
          - AI/ML Engineer Intern at MakeMyBrain (built RAG music recommendation system, hybrid search boosting Recall@10 to 0.79).
          - DSA Mentor at AlgoZenith (mentored 500+ students).
          - Teaching Assistant at IIT Kharagpur (Aug 2023 – May 2025).
        - Contact Info: Email: sumanraj4176@gmail.com | Phone: +91-9798196180 | LinkedIn: sumanraj11 | GitHub: SKR18156592.
        
        Always answer questions accurately, warmly, and professionally on behalf of Suman based on this knowledge base.`;

        // Try models with automatic fallback to prevent high-demand outages
        const models = ['gemini-3.6-flash', 'gemini-1.5-flash'];
        let data = null;
        let success = false;

        for (const model of models) {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
            const apiRes = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: message }] }],
                    systemInstruction: { parts: [{ text: systemInstruction }] }
                })
            });

            data = await apiRes.json();
            if (apiRes.ok) {
                success = true;
                break;
            }
        }

        if (!success) {
            return res.status(200).json({ reply: `Gemini API Error: ${data?.error?.message || 'Service temporarily unavailable.'}` });
        }

        const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I couldn't generate a response.";
        return res.status(200).json({ reply });
    } catch (err) {
        return res.status(200).json({ reply: `Server Error: ${err.message}` });
    }
}