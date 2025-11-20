import React, { useState, useCallback } from 'react';
import { QuizResult, UserAnswer, GroundedResult, QuizItem, PdfLayoutOptions } from '../types';
import { getGroundedExplanation } from '../services/geminiService';
import { speak } from '../services/audioService';
import { generateQuizPdf } from '../services/pdfGenerator';
import CheckIcon from './icons/CheckIcon';
import XIcon from './icons/XIcon';
import SpeakerIcon from './icons/SpeakerIcon';
import BookOpenIcon from './icons/BookOpenIcon';
import DownloadIcon from './icons/DownloadIcon';
import Spinner from './Spinner';
import MathText from './MathText';
import PdfSettingsModal from './PdfSettingsModal';

interface ResultsViewProps {
  result: QuizResult;
  items: QuizItem[];
  onRestart: () => void;
}

const AnswerReview: React.FC<{ answer: UserAnswer; index: number }> = ({ answer, index }) => {
  const [groundedResult, setGroundedResult] = useState<GroundedResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLearnMore = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getGroundedExplanation(answer.question, answer.options[answer.correctIndex], answer.topic);
      setGroundedResult(result);
    } catch (e: any) {
      setError(e.message || "Could not fetch explanation.");
    } finally {
      setIsLoading(false);
    }
  }, [answer]);

  return (
    <div className="bg-slate-900 p-4 rounded-lg border border-slate-700">
      <div className="flex items-start justify-between">
        <div className="font-semibold text-slate-200 mb-2 flex-grow pr-4">
            <MathText text={`${index + 1}. ${answer.question}`} isInline={false} />
        </div>
        {answer.isCorrect ? <CheckIcon className="text-green-500 flex-shrink-0" /> : <XIcon className="text-red-500 flex-shrink-0" />}
      </div>

      <div className="space-y-2 mt-2">
        {answer.options.map((option, optIndex) => {
          let optionClass = "text-slate-400";
          if (optIndex === answer.correctIndex) optionClass = "text-green-400";
          if (optIndex === answer.chosenIndex && !answer.isCorrect) optionClass = "text-red-400 line-through";
          return (
            <p key={optIndex} className={`${optionClass} flex items-center`}>
              <span className="font-mono mr-2">{String.fromCharCode(65 + optIndex)}</span>
              <MathText text={option} />
            </p>
          );
        })}
      </div>

      {answer.explanation && (
        <div className="mt-3 pt-3 border-t border-slate-700 flex items-start gap-2">
          <p className="text-sm text-slate-300 flex-grow"><strong className="font-semibold text-indigo-400">Explanation:</strong> {answer.explanation}</p>
          <button onClick={() => speak(answer.explanation!)} title="Read explanation" className="p-1 text-slate-500 hover:text-white transition-colors rounded-full hover:bg-slate-700 -mt-1 flex-shrink-0">
              <SpeakerIcon className="w-5 h-5"/>
          </button>
        </div>
      )}

      <div className="mt-3">
        {!groundedResult && !isLoading && (
            <button onClick={handleLearnMore} className="text-sm text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-2">
                <BookOpenIcon /> Learn More with Google Search
            </button>
        )}
        {isLoading && <div className="flex items-center gap-2 text-sm text-slate-400"><Spinner /> Fetching details...</div>}
        {error && <p className="text-sm text-red-400">{error}</p>}
        {groundedResult && (
            <div className="text-sm mt-3 pt-3 border-t border-slate-700 text-slate-300 space-y-3">
                <p><strong className="font-semibold text-indigo-400">Detailed Explanation:</strong> {groundedResult.text}</p>
                {groundedResult.sources.length > 0 && (
                    <div>
                        <strong className="font-semibold text-indigo-400">Sources:</strong>
                        <ul className="list-disc pl-5 mt-1 space-y-1">
                            {groundedResult.sources.map((source, i) => (
                                <li key={i}><a href={source.web?.uri} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">{source.web?.title || source.web?.uri}</a></li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        )}
      </div>
    </div>
  );
};


const ResultsView: React.FC<ResultsViewProps> = ({ result, items, onRestart }) => {
  const { score, total, timeTaken, answers } = result;
  const accuracy = total > 0 ? ((score / total) * 100).toFixed(1) : 0;
  
  const [isPdfSettingsModalOpen, setIsPdfSettingsModalOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  const handleGeneratePdf = async (options: PdfLayoutOptions) => {
    setIsPdfSettingsModalOpen(false);
    setIsGeneratingPdf(true);
    setPdfError(null);

    try {
      await generateQuizPdf(result, items, options);
    } catch (error: any) {
      console.error("Failed to generate PDF:", error);
      setPdfError(error.message || 'An unexpected error occurred during PDF generation.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <>
      <div className="flex flex-col">
        <div className="flex justify-between items-center mb-2">
          <h2 className="text-3xl font-bold text-slate-100">Quiz Complete!</h2>
          <button
            onClick={() => setIsPdfSettingsModalOpen(true)}
            disabled={isGeneratingPdf}
            className="px-4 py-2 bg-slate-700 text-white font-semibold rounded-lg shadow-md hover:bg-slate-600 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-wait"
          >
            {isGeneratingPdf ? <Spinner /> : <DownloadIcon />}
            {isGeneratingPdf ? 'Generating...' : 'Export to PDF'}
          </button>
        </div>
        <p className="text-slate-400 mb-8">Here's how you did:</p>
        {pdfError && <p className="text-red-400 mb-4 -mt-4">{pdfError}</p>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mb-10 text-center">
          <div className="bg-slate-700/50 p-6 rounded-lg">
            <p className="text-slate-400 text-sm font-medium">SCORE</p>
            <p className="text-4xl font-bold text-cyan-400 mt-2">{score}<span className="text-2xl text-slate-400">/{total}</span></p>
          </div>
          <div className="bg-slate-700/50 p-6 rounded-lg">
            <p className="text-slate-400 text-sm font-medium">ACCURACY</p>
            <p className="text-4xl font-bold text-indigo-400 mt-2">{accuracy}%</p>
          </div>
          <div className="bg-slate-700/50 p-6 rounded-lg">
            <p className="text-slate-400 text-sm font-medium">TIME TAKEN</p>
            <p className="text-4xl font-bold text-slate-300 mt-2">{formatTime(timeTaken)}</p>
          </div>
        </div>
        
        <h3 className="text-2xl font-semibold text-slate-100 mb-6 w-full text-left">Review Your Answers</h3>
        <div className="w-full space-y-4 max-h-[40vh] overflow-y-auto pr-2">
          {answers.map((answer, index) => (
            <AnswerReview key={index} answer={answer} index={index} />
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <button
            onClick={onRestart}
            className="px-8 py-3 bg-indigo-600 text-white font-semibold rounded-lg shadow-md hover:bg-indigo-500 transition-colors"
          >
            Take Another Quiz
          </button>
        </div>
      </div>

      <PdfSettingsModal 
        show={isPdfSettingsModalOpen}
        onClose={() => setIsPdfSettingsModalOpen(false)}
        onGenerate={handleGeneratePdf}
      />
    </>
  );
};

export default ResultsView;
