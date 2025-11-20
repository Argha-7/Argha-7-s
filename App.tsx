
import React, { useState, useCallback, useEffect } from 'react';
import { QuizItem, AppState, QuizResult } from './types';
import FileUpload from './components/FileUpload';
import QuizView from './components/QuizView';
import ResultsView from './components/ResultsView';
import ApiKeyPrompt from './components/ApiKeyPrompt';
import Spinner from './components/Spinner';
import HomeView from './components/HomeView';
import LiveConversationView from './components/LiveConversationView';


// Add global types for `window.aistudio` to avoid TS errors
// Fix: Inlining the type definition for `window.aistudio` resolves the "Subsequent property declarations"
// error by avoiding a named interface that might conflict with other declarations.
// The above comment is incorrect. The inline type causes a conflict.
// Using a named interface that matches the expected type `AIStudio` resolves the issue.
declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.HOME);
  const [quizItems, setQuizItems] = useState<QuizItem[]>([]);
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [totalTime, setTotalTime] = useState<number>(0);
  const [apiKeyStatus, setApiKeyStatus] = useState<'checking' | 'present' | 'absent'>('checking');

  const checkApiKey = useCallback(async () => {
    if (window.aistudio) {
        try {
            const hasKey = await window.aistudio.hasSelectedApiKey();
            setApiKeyStatus(hasKey ? 'present' : 'absent');
        } catch (e) {
            console.error("Error checking for API key:", e);
            setApiKeyStatus('absent');
        }
    } else {
        // Fallback for environments without the aistudio object
        console.warn('window.aistudio not found. Assuming API key is present.');
        setApiKeyStatus('present');
    }
  }, []);

  useEffect(() => {
      checkApiKey();
  }, [checkApiKey]);

  useEffect(() => {
    const handleApiKeyError = () => {
        console.log("API key permission error detected. Prompting user to select a new key.");
        setApiKeyStatus('absent');
    };
    window.addEventListener('gemini-api-permission-error', handleApiKeyError);
    return () => {
        window.removeEventListener('gemini-api-permission-error', handleApiKeyError);
    };
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
        await window.aistudio.openSelectKey();
        // Assume success and set status to present to avoid race condition
        setApiKeyStatus('present');
    }
  };

  const handleQuizStart = useCallback((items: QuizItem[], time: number) => {
    setQuizItems(items);
    setTotalTime(time);
    setAppState(AppState.QUIZ);
  }, []);

  const handleQuizFinish = useCallback((result: QuizResult) => {
    setQuizResult(result);
    setAppState(AppState.RESULTS);
  }, []);

  const handleRestart = useCallback(() => {
    setQuizItems([]);
    setQuizResult(null);
    setAppState(AppState.HOME);
  }, []);

  const handleSelectMode = (mode: 'QUIZ' | 'LIVE') => {
    if (mode === 'QUIZ') {
        setAppState(AppState.QUIZ_GENERATOR);
    } else {
        setAppState(AppState.LIVE_CONVERSATION);
    }
  };

  const handleGoHome = () => {
    setAppState(AppState.HOME);
  };


  const renderContent = () => {
    switch (appState) {
      case AppState.HOME:
        return <HomeView onSelectMode={handleSelectMode} />;
      case AppState.QUIZ_GENERATOR:
        return <FileUpload onQuizStart={handleQuizStart} />;
      case AppState.QUIZ:
        return <QuizView items={quizItems} totalTime={totalTime} onFinish={handleQuizFinish} />;
      case AppState.RESULTS:
        return quizResult && <ResultsView result={quizResult} items={quizItems} onRestart={handleRestart} />;
      case AppState.LIVE_CONVERSATION:
        return <LiveConversationView onGoHome={handleGoHome} />;
      default:
        return <HomeView onSelectMode={handleSelectMode} />;
    }
  };

  if (apiKeyStatus === 'checking') {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center">
        <Spinner />
        <p className="text-slate-400 mt-4">Checking API Key...</p>
      </div>
    );
  }

  if (apiKeyStatus === 'absent') {
    return <ApiKeyPrompt onSelectKey={handleSelectKey} />;
  }


  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400">
            QuizBot AI
          </h1>
          <p className="text-slate-400 mt-2">
            Transform any document into an interactive quiz.
          </p>
        </header>
        <main className="bg-slate-800 rounded-2xl shadow-2xl shadow-indigo-500/10 p-6 md:p-8 min-h-[50vh]">
          {renderContent()}
        </main>
        <footer className="text-center mt-8 text-slate-500 text-sm">
          <p>Powered by Gemini AI. Built with React & Tailwind CSS.</p>
        </footer>
      </div>
    </div>
  );
};

export default App;