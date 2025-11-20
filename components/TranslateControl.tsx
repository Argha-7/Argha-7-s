import React, { useState, useRef, useEffect } from 'react';
import GlobeIcon from './icons/GlobeIcon';
import Spinner from './Spinner';

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'Hindi' },
  { code: 'bn', name: 'Bengali' },
  { code: 'ur', name: 'Urdu' }
];

interface TranslateControlProps {
    onSelectLanguage: (langCode: string) => void;
    currentLang: string;
    isLoading: boolean;
    error: string | null;
}

const TranslateControl: React.FC<TranslateControlProps> = ({ onSelectLanguage, currentLang, isLoading, error }) => {
    const [isOpen, setIsOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    const handleSelect = (langCode: string) => {
        onSelectLanguage(langCode);
        setIsOpen(false);
    };

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [wrapperRef]);

    const currentLanguageName = LANGUAGES.find(l => l.code === currentLang)?.name || 'Translate';

    return (
        <div className="relative" ref={wrapperRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 text-sm text-slate-300 hover:text-white bg-slate-700/50 hover:bg-slate-700 px-3 py-1 rounded-full transition-colors"
                title="Translate question"
            >
                <GlobeIcon className="w-5 h-5" />
                <span>{isLoading ? 'Translating...' : currentLanguageName}</span>
                {isLoading && <Spinner />}
            </button>
            {isOpen && (
                <div className="absolute bottom-full right-0 mb-2 w-40 bg-slate-800 border border-slate-600 rounded-lg shadow-xl z-10">
                    <ul className="py-1">
                        {LANGUAGES.map(lang => (
                             <li key={lang.code}>
                                <button 
                                    onClick={() => handleSelect(lang.code)}
                                    className={`w-full text-left px-4 py-2 text-sm ${currentLang === lang.code ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
                                >
                                    {lang.name}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {error && <p className="absolute top-full right-0 mt-1 text-xs text-red-400 bg-slate-800 px-2 py-1 rounded">{error}</p>}
        </div>
    );
};

export default TranslateControl;