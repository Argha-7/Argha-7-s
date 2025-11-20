import React, { useState } from 'react';
import { PdfLayoutOptions } from '../types';
import XIcon from './icons/XIcon';

interface PdfSettingsModalProps {
    show: boolean;
    onClose: () => void;
    onGenerate: (options: PdfLayoutOptions) => void;
}

const SelectInput: React.FC<{label: string, value: any, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void, children: React.ReactNode}> = 
({ label, value, onChange, children }) => (
    <div>
        <label className="block mb-2 text-sm font-medium text-slate-300">{label}</label>
        <select 
            value={value} 
            onChange={onChange}
            className="bg-slate-700 border border-slate-600 text-white text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block w-full p-2.5"
        >
            {children}
        </select>
    </div>
);

const PdfSettingsModal: React.FC<PdfSettingsModalProps> = ({ show, onClose, onGenerate }) => {
    const [options, setOptions] = useState<PdfLayoutOptions>({
        questionsPerPage: 10,
        density: 'Cozy',
        columns: 1,
    });

    if (!show) return null;

    const handleGenerate = () => {
        onGenerate(options);
    };
    
    return (
        <div 
            className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
            onClick={onClose}
        >
            <div 
                className="bg-slate-800 rounded-xl shadow-2xl w-full max-w-md flex flex-col border border-slate-600"
                onClick={(e) => e.stopPropagation()}
            >
                <header className="flex items-center justify-between p-4 border-b border-slate-700">
                    <h2 className="text-xl font-bold text-slate-100">PDF Export Settings</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-700 hover:text-white">
                        <XIcon className="w-6 h-6"/>
                    </button>
                </header>
                <main className="p-6 space-y-6">
                    <SelectInput 
                        label="Questions per Page"
                        value={options.questionsPerPage}
                        onChange={(e) => setOptions(prev => ({...prev, questionsPerPage: parseInt(e.target.value, 10)}))}
                    >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={15}>15</option>
                        <option value={20}>20</option>
                    </SelectInput>

                    <SelectInput 
                        label="Density"
                        value={options.density}
                        onChange={(e) => setOptions(prev => ({...prev, density: e.target.value as PdfLayoutOptions['density']}))}
                    >
                        <option value="Comfortable">Comfortable (Larger text)</option>
                        <option value="Cozy">Cozy (Default)</option>
                        <option value="Compact">Compact (Smaller text)</option>
                    </SelectInput>

                    <SelectInput 
                        label="Columns"
                        value={options.columns}
                        onChange={(e) => setOptions(prev => ({...prev, columns: parseInt(e.target.value, 10) as PdfLayoutOptions['columns']}))}
                    >
                        <option value={1}>1 Column</option>
                        <option value={2}>2 Columns</option>
                    </SelectInput>

                </main>
                <footer className="p-4 bg-slate-900/50 border-t border-slate-700 flex justify-end gap-3">
                    <button 
                        onClick={onClose}
                        className="px-4 py-2 bg-slate-600 text-white font-semibold rounded-lg hover:bg-slate-500 transition-colors"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleGenerate}
                        className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors"
                    >
                        Generate PDF
                    </button>
                </footer>
            </div>
        </div>
    );
};

export default PdfSettingsModal;
