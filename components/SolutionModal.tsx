import React, { useState, useEffect } from 'react';
import Spinner from './Spinner';
import XIcon from './icons/XIcon';
import TranslateControl from './TranslateControl';
import { translateText } from '../services/geminiService';

interface SolutionModalProps {
    show: boolean;
    onClose: () => void;
    content: string | null;
    isLoading: boolean;
    error: string | null;
}

const SolutionModal: React.FC<SolutionModalProps> = ({ show, onClose, content, isLoading, error }) => {
    const [translatedContent, setTranslatedContent] = useState<string | null>(null);
    const [targetLang, setTargetLang] = useState('en');
    const [isTranslating, setIsTranslating] = useState(false);
    const [translationError, setTranslationError] = useState<string | null>(null);

    useEffect(() => {
        // Reset translation state when the modal is shown or the original content changes
        if (show) {
            setTranslatedContent(null);
            setTargetLang('en');
            setTranslationError(null);
        }
    }, [show, content]);

    const handleTranslate = async (langCode: string) => {
        setTargetLang(langCode);
        setTranslationError(null);

        if (langCode === 'en' || !content) {
            setTranslatedContent(null);
            return;
        }

        setIsTranslating(true);
        try {
            const result = await translateText(content, langCode);
            setTranslatedContent(result);
        } catch (e: any) {
            setTranslationError(e.message || 'Translation failed.');
        } finally {
            setIsTranslating(false);
        }
    };
    
    if (!show) {
        return null;
    }

    const displayContent = translatedContent || content;

    return (
        <div 
            className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
            onClick={onClose}
        >
            <div 
                className="bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col border border-slate-600"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex items-center justify-between p-4 border-b border-slate-700 flex-shrink-0">
                    <h2 className="text-xl font-bold text-slate-100">Detailed Solution</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-700 hover:text-white">
                        <XIcon className="w-6 h-6"/>
                    </button>
                </header>
                <main className="p-6 overflow-y-auto flex-grow">
                    {isLoading && (
                        <div className="flex flex-col items-center justify-center text-center text-slate-400">
                            <Spinner />
                            <p className="mt-4">Generating solution...</p>
                        </div>
                    )}
                    {error && <p className="text-red-400">{error}</p>}
                    {displayContent && (
                         <div
                            className="text-slate-300 prose prose-invert prose-p:text-slate-300 prose-strong:text-indigo-400"
                            style={{ whiteSpace: 'pre-wrap' }}
                        >
                            {displayContent}
                        </div>
                    )}
                </main>
                <footer className="p-4 border-t border-slate-700 flex-shrink-0 flex justify-end">
                    <TranslateControl
                        onSelectLanguage={handleTranslate}
                        currentLang={targetLang}
                        isLoading={isTranslating}
                        error={translationError}
                    />
                </footer>
            </div>
        </div>
    );
};

export default SolutionModal;
