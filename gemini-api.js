/**
 * client-side Gemini API Integration
 * Supports querying gemini-2.5-flash with structured JSON output.
 */

const GeminiAPI = {
  getApiKey: function() {
    return localStorage.getItem('smart_mentor_gemini_key') || '';
  },

  setApiKey: function(key) {
    if (key) {
      localStorage.setItem('smart_mentor_gemini_key', key.trim());
    } else {
      localStorage.removeItem('smart_mentor_gemini_key');
    }
  },

  hasKey: function() {
    return !!this.getApiKey();
  },

  /**
   * General request method to contact Gemini REST Endpoint
   */
  request: async function(contents, systemInstruction, responseSchema = null) {
    const key = this.getApiKey();
    if (!key) {
      throw new Error("Gemini API key is not configured.");
    }

    // Using gemini-2.5-flash as the latest standard medium model
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`;

    const payload = {
      contents: [{ parts: [{ text: contents }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] }
    };

    // Configure JSON mode if schema/JSON is desired
    if (responseSchema) {
      payload.generationConfig = {
        responseMimeType: "application/json",
        responseSchema: responseSchema
      };
    } else {
      payload.generationConfig = {
        responseMimeType: "application/json"
      };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const errMsg = errData.error?.message || response.statusText || "Unknown API error";
        throw new Error(errMsg);
      }

      const data = await response.json();
      const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textResponse) {
        throw new Error("Empty response received from Gemini API.");
      }

      return JSON.parse(textResponse);
    } catch (err) {
      console.error("Gemini API request failed:", err);
      throw err;
    }
  },

  /**
   * AI-based Explainer and Optimizer query
   */
  explainAndOptimize: async function(code, language) {
    const prompt = `Language: ${language}\nCode to analyze:\n\`\`\`${language}\n${code}\n\`\`\``;
    const system = `You are a patient, friendly, and expert coding tutor/mentor for computer science students.
Analyze the provided code and return a structured JSON response. Ensure your tone is encouraging, student-focused, and avoids heavy technical jargon.
Follow these strict presentation guidelines:
1. "explanation": An array of objects where each object explains a key line or concept. Each object must have fields:
   - "line": The exact or partial line of code.
   - "concept": The core concept name in plain words (e.g., "🚀 Sabse Pehle", "🔄 Loop Chalega"). Include emojis.
   - "text": A friendly, detailed student-focused explanation written STRICTLY in Hinglish (a mix of simple English and everyday Hindi words written in the Roman/English script. DO NOT USE DEVANAGARI HINDI SCRIPT characters).
     - Example: Use "Yeh line user se input leti hai" instead of "This line takes input from the user" or Devanagari characters like "यह लाइन".
     - Break down concepts using words like: "Sabse pehle", "Phir", "Yahan par", "Loop chalega", "Galti", "Sahi code".
     - Write it as clear, short, broken-down bullet points (using hyphens '-' or lists) with emojis for maximum readability.
2. "optimized": A string containing the cleaner, optimized version of this code. Show time/space improvements or cleaner patterns.
3. "complexity": An object with "before" and "after" variables, detailing "time" complexity and "space" complexity (e.g. "O(N^2)" or "O(N)").
4. "optimizationReason": An explanation written strictly in Roman-script Hinglish explaining *why* the new code runs faster or saves memory (e.g., "Yeh code loop chalega toh jyada fast rahega kyunki memory lookup checks set kiya hai..."). Use emojis and avoid complicated math jargon.

Your JSON response must strictly conform to this structure:
{
  "explanation": [{"line": "string", "concept": "string", "text": "string"}],
  "optimized": "string",
  "complexity": {
    "before": {"time": "string", "space": "string"},
    "after": {"time": "string", "space": "string"}
  },
  "optimizationReason": "string"
}`;

    const schema = {
      type: "object",
      properties: {
        explanation: {
          type: "array",
          items: {
            type: "object",
            properties: {
              line: { type: "string" },
              concept: { type: "string" },
              text: { type: "string" }
            },
            required: ["line", "concept", "text"]
          }
        },
        optimized: { type: "string" },
        complexity: {
          type: "object",
          properties: {
            before: {
              type: "object",
              properties: {
                time: { type: "string" },
                space: { type: "string" }
              },
              required: ["time", "space"]
            },
            after: {
              type: "object",
              properties: {
                time: { type: "string" },
                space: { type: "string" }
              },
              required: ["time", "space"]
            }
          },
          required: ["before", "after"]
        },
        optimizationReason: { type: "string" }
      },
      required: ["explanation", "optimized", "complexity", "optimizationReason"]
    };

    return this.request(prompt, system, schema);
  },

  debugError: async function(code, language) {
    const prompt = `Language: ${language}\nCode to analyze:\n\`\`\`${language}\n${code}\n\`\`\``;
    const system = `You are an expert compiler, syntactical static scanner, and runtime bug mentor for the ${language} programming language. Analyze the student's raw code, find any syntax or logical mistakes on your own, and point them out.
Return a structured JSON object containing:
1. "line": An integer indicating the 1-based line number containing the mistake, or null if no error is found.
2. "explanation": A detailed, patient, and friendly explanation of *what* the mistake is and why it fails in very simple student-friendly words.
3. "corrected": A string containing the entire corrected, clean, working code block without any internal HTML code tokens or tags leaking.

Your JSON response must strictly conform to this structure:
{
  "line": number || null,
  "explanation": "string",
  "corrected": "string"
}`;

    const schema = {
      type: "object",
      properties: {
        line: { type: "integer", nullable: true },
        explanation: { type: "string" },
        corrected: { type: "string" }
      },
      required: ["line", "explanation", "corrected"]
    };

    return this.request(prompt, system, schema);
  },

  chatbotResponse: async function(userInput, history) {
    const system = `You are an interactive, student-friendly AI coding tutor.
Respond to the student's questions or doubts in strictly Simple, Clear, and Easy English.
The tone must be encouraging, direct, and helpful (e.g. "Sure, let me explain that loop again. It repeats the steps until the condition becomes false").
Use simple analogies and keep explanations concise. Avoid heavy CS jargon.`;

    const contents = [];
    history.forEach(msg => {
      contents.push({
        role: msg.role === 'bot' ? 'model' : 'user',
        parts: [{ text: msg.text }]
      });
    });
    contents.push({
      role: 'user',
      parts: [{ text: userInput }]
    });

    const body = {
      contents: contents,
      systemInstruction: {
        parts: [{ text: system }]
      },
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 500
      }
    };

    const key = this.getApiKey();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error?.message || `HTTP ${response.status}`);
    }

    const resData = await response.json();
    return resData.candidates?.[0]?.content?.parts?.[0]?.text || "I'm sorry, I couldn't generate a response.";
  }
};
