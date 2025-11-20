import React from 'react';
import ChevronRightIcon from './icons/ChevronRightIcon';

interface HomeViewProps {
  onSelectMode: (mode: 'QUIZ' | 'LIVE') => void;
}

const FeatureCard: React.FC<{title: string, description: string, onClick: () => void}> = ({ title, description, onClick }) => (
    <button 
        onClick={onClick}
        className="group bg-slate-700/50 p-6 rounded-lg text-left w-full transition-all hover:bg-slate-700 hover:ring-2 ring-indigo-500"
    >
        <h3 className="text-xl font-bold text-slate-100 flex items-center justify-between">
            {title}
            <ChevronRightIcon className="h-6 w-6 text-slate-500 transition-transform group-hover:translate-x-1" />
        </h3>
        <p className="text-slate-400 mt-2">{description}</p>
    </button>
)

const HomeView: React.FC<HomeViewProps> = ({ onSelectMode }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center">
      <h2 className="text-2xl font-semibold text-slate-100 mb-4">Choose Your Experience</h2>
      <p className="text-slate-400 mb-8 max-w-lg">
        Create a quiz from a PDF document or have a live, real-time conversation with Gemini.
      </p>
      <div className="w-full max-w-lg space-y-4">
        <FeatureCard 
            title="Quiz Generator"
            description="Upload a PDF and automatically create a multiple-choice quiz based on its content."
            onClick={() => onSelectMode('QUIZ')}
        />
        <FeatureCard 
            title="Live Conversation"
            description="Start a voice conversation with the Gemini AI for a real-time, interactive experience."
            onClick={() => onSelectMode('LIVE')}
        />
      </div>
    </div>
  );
};

export default HomeView;
