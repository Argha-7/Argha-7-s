
import React from 'react';

interface ApiKeyPromptProps {
  onSelectKey: () => void;
}

const ApiKeyPrompt: React.FC<ApiKeyPromptProps> = ({ onSelectKey }) => {
  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-lg mx-auto text-center bg-slate-800 rounded-2xl shadow-2xl p-8">
        <h2 className="text-3xl font-bold text-slate-100 mb-4">
          Select Your API Key
        </h2>
        <p className="text-slate-400 mb-6">
          To use QuizBot AI, you need to select a Google AI API key. Your key is required to make requests to the Gemini model.
        </p>
        <button
          onClick={onSelectKey}
          className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-500 transition-colors"
        >
          Select API Key
        </button>
        <p className="text-xs text-slate-500 mt-6">
            For information about API keys and billing, see the <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline">Google AI documentation</a>.
        </p>
      </div>
    </div>
  );
};

export default ApiKeyPrompt;
