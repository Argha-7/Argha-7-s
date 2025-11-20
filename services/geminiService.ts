
import { GoogleGenAI, Type } from "@google/genai";
import { QuizItem, Difficulty, GroundedResult, GroundedSource } from '../types';

export const handleApiError = (error: any) => {
    console.error("Error calling Gemini API:", error);
    // The error object might be structured differently based on the source.
    // We check for common signs of a permission/API key issue.
    const errorMessage = JSON.stringify(error).toLowerCase();
    if (errorMessage.includes('permission_denied') || 
        errorMessage.includes('api key not valid') ||
        (error?.error?.code === 403)) {
        window.dispatchEvent(new CustomEvent('gemini-api-permission-error'));
    }
};

const mcqSchema = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      description: "An array of multiple-choice question items.",
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: "The question text."
          },
          options: {
            type: Type.ARRAY,
            description: "An array of exactly 4 possible answers.",
            items: { type: Type.STRING },
          },
          correctIndex: {
            type: Type.INTEGER,
            description: "The 0-based index of the correct option in the 'options' array."
          },
          explanation: {
            type: Type.STRING,
            description: "A brief explanation of why the correct answer is right."
          },
          topic: {
            type: Type.STRING,
            description: "The subject or topic of the question."
          },
          difficulty: {
            type: Type.STRING,
            description: "The difficulty of the question.",
            enum: [Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD]
          },
        },
        required: ["question", "options", "correctIndex", "topic"]
      }
    }
  },
  required: ["items"]
};

export const extractMCQsFromText = async (text: string): Promise<QuizItem[]> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    const systemInstruction = `You are an expert at creating educational content. Your task is to analyze the provided text and convert it into a series of high-quality Multiple Choice Questions (MCQs).
- Each MCQ must have exactly 4 options.
- If the text provides questions and options, use them. If it only provides questions, generate plausible and distinct options.
- If the correct answer isn't specified, infer it from the text.
- Provide a concise explanation for each correct answer.
- Categorize each question by topic and difficulty (EASY, MEDIUM, HARD).
- Output the result strictly in the specified JSON format.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `From the following text, extract MCQs. Output strictly in JSON. Text:\n---\n${text}\n---`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: mcqSchema,
        temperature: 0.2
      }
    });

    const jsonString = response.text.trim();
    const parsedJson = JSON.parse(jsonString);

    if (parsedJson && Array.isArray(parsedJson.items)) {
      // Additional validation to ensure options array has 4 items
      return parsedJson.items.filter((item: any) => 
        item.question && 
        Array.isArray(item.options) && 
        item.options.length === 4 && 
        typeof item.correctIndex === 'number' &&
        item.correctIndex >= 0 && item.correctIndex < 4
      );
    }
    return [];
  } catch (error) {
    handleApiError(error);
    throw new Error("Failed to extract questions from the provided text. The AI model might be busy or the text format is unsupported.");
  }
};

export const generateMCQsFromText = async (text: string): Promise<QuizItem[]> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    const systemInstruction = `You are an expert educator and exam question creator. Your task is to analyze the provided text from a book or document and generate high-quality Multiple Choice Questions (MCQs) based on the concepts within it.
- Prioritize questions that test understanding of concepts, not just rote memorization of trivia.
- Generate a question, 4 plausible and distinct options, and identify the correct answer.
- Provide a concise explanation for why the answer is correct, based on the source text.
- Categorize each question by its main topic and difficulty (EASY, MEDIUM, HARD).
- Ensure your output is strictly in the specified JSON format. Do not create questions that are already explicitly stated in the text.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: `From the following text, generate new MCQs based on its concepts. Output strictly in JSON. Text:\n---\n${text}\n---`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: mcqSchema,
        temperature: 0.4 // Slightly higher temp for more creative question generation
      }
    });

    const jsonString = response.text.trim();
    const parsedJson = JSON.parse(jsonString);

    if (parsedJson && Array.isArray(parsedJson.items)) {
       return parsedJson.items.filter((item: any) => 
        item.question && 
        Array.isArray(item.options) && 
        item.options.length === 4 && 
        typeof item.correctIndex === 'number' &&
        item.correctIndex >= 0 && item.correctIndex < 4
      );
    }
    return [];
  } catch (error) {
    handleApiError(error);
    throw new Error("Failed to generate questions from the provided text. The AI model might be busy or the content is not suitable for question generation.");
  }
};


export const getGroundedExplanation = async (question: string, correctAnswer: string, topic?: string): Promise<GroundedResult> => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
        const prompt = `On the topic of "${topic || 'general knowledge'}", explain why the answer "${correctAnswer}" is correct for the question: "${question}". Use reliable sources to provide a clear, concise, and accurate explanation.`;
        
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }],
            },
        });

        const sources: GroundedSource[] = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        
        return {
            text: response.text,
            sources: sources.filter(s => s.web?.uri)
        };
    } catch (error) {
        handleApiError(error);
        throw new Error("Failed to get a grounded explanation.");
    }
};

const translationSchema = {
    type: Type.OBJECT,
    properties: {
        question: {
            type: Type.STRING,
            description: "The translated question."
        },
        options: {
            type: Type.ARRAY,
            description: "An array of 4 translated options.",
            items: { type: Type.STRING }
        }
    },
    required: ["question", "options"]
};

export const translateQuizItem = async (question: string, options: string[], targetLanguage: string): Promise<{question: string, options: string[]}> => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
        const prompt = `Translate the following quiz question and its four options into ${targetLanguage}.
        Question: "${question}"
        Options:
        1. ${options[0]}
        2. ${options[1]}
        3. ${options[2]}
        4. ${options[3]}
        
        Return the response ONLY in the specified JSON format. Ensure the array of translated options has exactly 4 elements.`;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: translationSchema,
                temperature: 0.1
            }
        });

        const jsonString = response.text.trim();
        const parsedJson = JSON.parse(jsonString);

        if (parsedJson && parsedJson.question && Array.isArray(parsedJson.options) && parsedJson.options.length === 4) {
            return parsedJson;
        }
        
        throw new Error("Invalid translation format received from AI.");

    } catch (error) {
        handleApiError(error);
        throw new Error(`Failed to translate to ${targetLanguage}.`);
    }
};

export const getSolution = async (question: string, options: string[], correctAnswer: string, topic?: string): Promise<string> => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
        const prompt = `You are a helpful quiz assistant. For the following multiple-choice question, provide a detailed solution.
Question: "${question}"
Options: [${options.join(', ')}]
Correct Answer: "${correctAnswer}"
Topic: "${topic || 'General Knowledge'}"

Your task:
1. First, analyze if this is a problem-solving question (e.g., math, logic, science problem) or a general knowledge/fact-based question.
2. If it is a problem-solving question, provide a clear, step-by-step solution and conclude with a "Short Trick" or "Key Tip" if one applies.
3. If it is a general knowledge question, provide a concise but detailed explanation of why the correct answer is right, including relevant context or interesting facts.
4. Format your response using Markdown for readability (e.g., use bolding for headers like "**Step-by-Step Solution**" or "**Detailed Explanation**"). Do not use level 1 headers (e.g. # Header).`;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt
        });

        return response.text;
    } catch (error) {
        handleApiError(error);
        throw new Error("Failed to generate a solution.");
    }
};

export const translateText = async (text: string, targetLanguage: string): Promise<string> => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
        const prompt = `Translate the following text into ${targetLanguage}. Return only the translated text, without any introductory phrases or labels.
        
        Text to translate:
        ---
        ${text}
        ---`;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                temperature: 0.1
            }
        });

        return response.text.trim();

    } catch (error) {
        handleApiError(error);
        throw new Error(`Failed to translate text to ${targetLanguage}.`);
    }
};