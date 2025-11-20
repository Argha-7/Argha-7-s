import React, { useState, useEffect, useCallback, useRef } from 'react';
import { QuizItem, UserAnswer, QuizResult } from '../types';
import { speak } from '../services/audioService';
import { translateQuizItem, getSolution } from '../services/geminiService';
import CheckIcon from './icons/CheckIcon';
import XIcon from './icons/XIcon';
import ClockIcon from './icons/ClockIcon';
import ChevronLeftIcon from './icons/ChevronLeftIcon';
import ChevronRightIcon from './icons/ChevronRightIcon';
import SpeakerIcon from './icons/SpeakerIcon';
import TranslateControl from './TranslateControl';
import LightbulbIcon from './icons/LightbulbIcon';
import SolutionModal from './SolutionModal';
import MathText from './MathText';


interface QuizViewProps {
  items: QuizItem[];
  onFinish: (result: QuizResult) => void;
  totalTime: number;
}

const QuizView: React.FC<QuizViewProps> = ({ items, onFinish, totalTime }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [isAnswered, setIsAnswered] = useState(false);
  const [startTime] = useState(Date.now());
  const [totalTimeLeft, setTotalTimeLeft] = useState<number | null>(
    totalTime > 0 ? totalTime : null
  );

  const [translatedItem, setTranslatedItem] = useState<{ question: string; options: string[] } | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState('en');

  const [solution, setSolution] = useState<string | null>(null);
  const [isFetchingSolution, setIsFetchingSolution] = useState(false);
  const [solutionError, setSolutionError] = useState<string | null>(null);
  const [isSolutionVisible, setIsSolutionVisible] = useState(false);

  const totalTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const finishQuiz = useCallback(() => {
    if (totalTimerRef.current) clearInterval(totalTimerRef.current);
    const endTime = Date.now();
    const timeTaken = Math.floor((endTime - startTime) / 1000);
    const score = userAnswers.filter(a => a.isCorrect).length;

    onFinish({
      answers: userAnswers,
      score,
      total: items.length,
      timeTaken,
    });
  }, [items.length, onFinish, startTime, userAnswers]);

  const handleNext = useCallback(() => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      finishQuiz();
    }
  }, [currentIndex, items.length, finishQuiz]);
  
  // This effect manages the TOTAL quiz timer
  useEffect(() => {
    if (totalTime <= 0) {
      setTotalTimeLeft(null);
      return;
    }

    totalTimerRef.current = setInterval(() => {
      setTotalTimeLeft(prevTime => {
        if (prevTime !== null && prevTime > 1) {
          return prevTime - 1;
        }
        finishQuiz(); // Time is up
        return 0;
      });
    }, 1000);

    // Cleanup function
    return () => {
      if (totalTimerRef.current) {
        clearInterval(totalTimerRef.current);
      }
    };
  }, [totalTime, finishQuiz]);


  // This effect resets all question-specific state when the user navigates
  useEffect(() => {
    const userAnswer = userAnswers.find(a => a.itemIndex === currentIndex);
    if (userAnswer) {
        setSelectedOption(userAnswer.chosenIndex);
        setIsAnswered(true);
    } else {
        setSelectedOption(null);
        setIsAnswered(false);
    }
    
    setTranslatedItem(null);
    setTargetLang('en');
    setTranslationError(null);
    setIsTranslating(false);
    setSolution(null);
    setIsFetchingSolution(false);
    setSolutionError(null);
    setIsSolutionVisible(false);
  }, [currentIndex, userAnswers]);

  const handleSelectOption = useCallback((index: number) => {
    if (isAnswered) return;
    setSelectedOption(index);
    setIsAnswered(true);

    const currentItem = items[currentIndex];
    const isCorrect = index === currentItem.correctIndex;

    setUserAnswers(prev => [
      ...prev.filter(a => a.itemIndex !== currentIndex), // Allow changing answer on review
      {
        itemIndex: currentIndex,
        question: currentItem.question,
        options: currentItem.options,
        chosenIndex: index,
        correctIndex: currentItem.correctIndex,
        isCorrect,
        explanation: currentItem.explanation,
        topic: currentItem.topic,
      }
    ]);
  }, [currentIndex, isAnswered, items]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '4' && !isAnswered) {
        handleSelectOption(parseInt(e.key, 10) - 1);
      }
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        if(isAnswered) handleNext();
      }
       if (e.key === 'ArrowLeft' && currentIndex > 0) {
        setCurrentIndex(prev => prev - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAnswered, handleNext, currentIndex, handleSelectOption]);

  const handleTranslate = async (langCode: string) => {
    setTargetLang(langCode);
    setTranslationError(null);

    if (langCode === 'en') {
        setTranslatedItem(null);
        return;
    }

    setIsTranslating(true);
    try {
        const currentItem = items[currentIndex];
        const result = await translateQuizItem(currentItem.question, currentItem.options, langCode);
        setTranslatedItem(result);
    } catch (error: any) {
        setTranslationError(error.message || 'Translation failed.');
    } finally {
        setIsTranslating(false);
    }
  };

  const handleShowSolution = async () => {
    setSolutionError(null);
    setIsSolutionVisible(true);
    
    // Don't re-fetch if solution is already loaded
    if(solution) return;

    setIsFetchingSolution(true);
    try {
      const currentItem = items[currentIndex];
      const result = await getSolution(
        currentItem.question,
        currentItem.options,
        currentItem.options[currentItem.correctIndex],
        currentItem.topic
      );
      setSolution(result);
    } catch (error: any) {
      setSolutionError(error.message || 'Failed to load solution.');
    } finally {
      setIsFetchingSolution(false);
    }
  };

  const currentItem = items[currentIndex];
  const displayItem = {
    question: translatedItem?.question || currentItem.question,
    options: translatedItem?.options || currentItem.options,
  };
  const progressPercentage = ((currentIndex + 1) / items.length) * 100;
  
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSpeakQuestion = () => {
    speak(displayItem.question);
  }

  return (
    <div className="flex flex-col">
      <div className="mb-6 flex justify-between items-center text-sm text-slate-400">
        <div>Question <strong>{currentIndex + 1}</strong> of <strong>{items.length}</strong></div>
        <div className="flex items-center gap-4">
            <TranslateControl 
                onSelectLanguage={handleTranslate}
                currentLang={targetLang}
                isLoading={isTranslating}
                error={translationError}
            />
            {totalTimeLeft !== null && (
              <div className="flex items-center gap-2 bg-slate-700 px-3 py-1 rounded-full">
                  <ClockIcon />
                  <span>{formatTime(totalTimeLeft)}</span>
              </div>
            )}
        </div>
      </div>
      
      <div className="w-full bg-slate-700 rounded-full h-2.5 mb-6">
        <div className="bg-indigo-500 h-2.5 rounded-full" style={{ width: `${progressPercentage}%` }}></div>
      </div>

      <div className="mb-6 flex items-start gap-4">
        <h2 className="text-xl md:text-2xl font-semibold text-slate-100 flex-grow">
          <MathText text={displayItem.question} isInline={false} />
        </h2>
        <button onClick={handleSpeakQuestion} title="Read question aloud" className="p-2 text-slate-400 hover:text-white transition-colors rounded-full hover:bg-slate-700">
          <SpeakerIcon className="w-6 h-6"/>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {displayItem.options.map((option, index) => {
          const isSelected = selectedOption === index;
          const isCorrect = currentItem.correctIndex === index;
          
          let buttonClass = "p-4 border-2 rounded-lg text-left transition-all duration-300 flex items-center justify-between text-slate-300 border-slate-600 hover:bg-slate-700 hover:border-indigo-500";

          if (isAnswered) {
            if (isCorrect) {
              buttonClass = "p-4 border-2 rounded-lg text-left transition-all duration-300 flex items-center justify-between text-green-300 border-green-500 bg-green-500/20";
            } else if (isSelected && !isCorrect) {
              buttonClass = "p-4 border-2 rounded-lg text-left transition-all duration-300 flex items-center justify-between text-red-300 border-red-500 bg-red-500/20";
            } else {
               buttonClass += " opacity-60";
            }
          }
          
          return (
            <button key={index} onClick={() => handleSelectOption(index)} disabled={isAnswered} className={buttonClass}>
                <span className="flex items-center text-left">
                  <span className="font-bold mr-2">{String.fromCharCode(65 + index)}.</span>
                  <MathText text={option} />
                </span>
                {isAnswered && isCorrect && <CheckIcon />}
                {isAnswered && isSelected && !isCorrect && <XIcon />}
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div className="mt-6 text-left p-4 bg-slate-700/50 rounded-lg space-y-4">
            {currentItem.explanation && (
                <div>
                    <p className="text-slate-300">
                        <strong className="font-semibold text-indigo-400">Explanation:</strong> {currentItem.explanation}
                    </p>
                </div>
            )}
            <div>
                <button
                    onClick={handleShowSolution}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-700 text-slate-200 rounded-lg hover:bg-slate-600 transition-colors"
                >
                    <LightbulbIcon />
                    Show Detailed Solution
                </button>
            </div>
        </div>
       )}

      <div className="mt-8 flex justify-between">
          <button onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))} disabled={currentIndex === 0} className="px-4 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 disabled:opacity-50 flex items-center gap-2"><ChevronLeftIcon /> Prev</button>
          <button onClick={handleNext} disabled={!isAnswered && currentIndex < items.length - 1} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center gap-2 disabled:bg-slate-600 disabled:cursor-not-allowed">
            {currentIndex === items.length - 1 ? 'Finish' : 'Next'} <ChevronRightIcon/>
          </button>
      </div>
      
      <SolutionModal 
        show={isSolutionVisible}
        onClose={() => setIsSolutionVisible(false)}
        content={solution}
        isLoading={isFetchingSolution}
        error={solutionError}
      />

    </div>
  );
};

export default QuizView;