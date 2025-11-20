import React, { useState, useCallback, useRef, useEffect } from 'react';
import { extractMCQsFromText, generateMCQsFromText } from '../services/geminiService';
import { processPdf } from '../services/pdfProcessor';
import { processImages } from '../services/imageProcessor';
import { QuizItem, ProcessingStatus } from '../types';
import Spinner from './Spinner';
import ImageIcon from './icons/ImageIcon';
import XIcon from './icons/XIcon';
import BookOpenIcon from './icons/BookOpenIcon';

interface FileUploadProps {
  onQuizStart: (items: QuizItem[], totalTime: number) => void;
}

const UploadIcon: React.FC<{className?: string}> = ({ className = "w-10 h-10 mx-auto text-slate-500" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l-3.75 3.75M12 9.75l3.75 3.75M3 10.5v6A2.25 2.25 0 005.25 18.75h13.5A2.25 2.25 0 0021 16.5v-6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 10.5z" />
    </svg>
);

const FileUpload: React.FC<FileUploadProps> = ({ onQuizStart }) => {
  const [activeTab, setActiveTab] = useState<'pdf' | 'image' | 'generate'>('pdf');
  const [processingStatus, setProcessingStatus] = useState<ProcessingStatus>(ProcessingStatus.IDLE);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [totalTimeInMinutes, setTotalTimeInMinutes] = useState('10');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);

  // Effect to create and clean up object URLs for image previews
  useEffect(() => {
    const newPreviews = imageFiles.map(file => URL.createObjectURL(file));
    setImagePreviews(newPreviews);

    // Cleanup function to revoke object URLs and prevent memory leaks
    return () => {
      newPreviews.forEach(url => URL.revokeObjectURL(url));
    };
  }, [imageFiles]);


  const updateStatus = (status: ProcessingStatus, message?: string) => {
    setProcessingStatus(status);
    if(message) setStatusMessage(message);
  };
  
  const handleQuizGeneration = useCallback(async (text: string, isGeneration: boolean) => {
      if (!text.trim()) {
        setError('Could not extract any text from the document.');
        updateStatus(ProcessingStatus.IDLE);
        return;
      }
      
      const statusMsg = isGeneration ? 'Generating new questions with AI...' : 'Extracting questions with AI...';
      updateStatus(ProcessingStatus.GENERATING, statusMsg);
      
      const mcqFunction = isGeneration ? generateMCQsFromText : extractMCQsFromText;
      const items = await mcqFunction(text);

      if (items.length > 0) {
        const totalTimeInSeconds = (parseInt(totalTimeInMinutes, 10) || 0) * 60;
        onQuizStart(items, totalTimeInSeconds);
      } else {
        const errorMsg = isGeneration ? 'AI could not generate any valid questions from the document.' : 'AI could not extract any valid questions from the document.';
        setError(errorMsg);
        updateStatus(ProcessingStatus.IDLE);
      }
  }, [onQuizStart, totalTimeInMinutes]);

  const handleFileProcessing = useCallback(async (file: File | null) => {
    if (!file) return;
    setError(null);
    try {
      let text = '';
      if (file.type === 'application/pdf') {
        updateStatus(ProcessingStatus.PARSING, 'Preparing to process PDF...');
        text = await processPdf(file, updateStatus);
      } else if (file.type.startsWith('image/')) {
        updateStatus(ProcessingStatus.OCR, 'Preparing to process image...');
        text = await processImages([file], updateStatus);
      } else {
        setError('Unsupported file type. Please upload a PDF or an image.');
        return;
      }
      await handleQuizGeneration(text, activeTab === 'generate');
    } catch (e: unknown) {
      console.error(e);
      // Fix: The error object `e` is of type `unknown`. Check if it's an Error instance before accessing `e.message`.
      if (e instanceof Error) {
        setError(e.message || 'An unknown error occurred during processing.');
      } else {
        setError('An unknown error occurred during processing.');
      }
      updateStatus(ProcessingStatus.IDLE);
    }
  }, [activeTab, handleQuizGeneration]);
  
  const handleExtractFromImages = useCallback(async () => {
    if (imageFiles.length === 0) {
        setError("Please select one or more image files.");
        return;
    }
    setError(null);
    updateStatus(ProcessingStatus.OCR, 'Preparing to process images...');
    try {
        const text = await processImages(imageFiles, updateStatus);
        await handleQuizGeneration(text, false);
    } catch (e: unknown) {
        console.error(e);
        // Fix: The error object `e` is of type `unknown`. Check if it's an Error instance before accessing `e.message`.
        if (e instanceof Error) {
            setError(e.message || 'An unknown error occurred during processing.');
        } else {
            setError('An unknown error occurred during processing.');
        }
        updateStatus(ProcessingStatus.IDLE);
    }
  }, [imageFiles, handleQuizGeneration]);
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (activeTab === 'image') {
          const newFiles = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'));
          setImageFiles(prev => [...prev, ...newFiles]);
      } else {
          handleFileProcessing(file);
      }
  };

  const handleDragEvents = (e: React.DragEvent<HTMLDivElement>, over: boolean) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(over);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      handleDragEvents(e, false);
      const files = e.dataTransfer.files;
      if (!files || files.length === 0) return;

      if (activeTab === 'image') {
          const newFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
          setImageFiles(prev => [...prev, ...newFiles]);
      } else {
          handleFileProcessing(files[0]);
      }
  };
  
  const handleRemoveImage = (indexToRemove: number) => {
      setImageFiles(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const handleTimerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (/^\d*$/.test(value)) setTotalTimeInMinutes(value);
  };

  const isLoading = processingStatus !== ProcessingStatus.IDLE;

  const renderStatus = () => (
      <div className="mt-6 flex flex-col items-center justify-center text-center">
          <Spinner />
          <p className="text-lg font-semibold text-slate-200 mt-4 capitalize">{processingStatus}...</p>
          <p className="text-slate-400">{statusMessage}</p>
      </div>
  );

  const TabButton: React.FC<{isActive: boolean, onClick: () => void, children: React.ReactNode, icon: React.ReactNode}> = ({isActive, onClick, children, icon}) => (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 md:px-6 py-3 font-semibold transition-colors duration-200 text-sm md:text-base ${
          isActive
          ? 'border-b-2 border-indigo-500 text-white'
          : 'text-slate-400 hover:text-white border-b-2 border-transparent'
      }`}
    >
      {icon}
      {children}
    </button>
  );

  const getTabInfo = () => {
    switch(activeTab) {
      case 'pdf':
        return {
          title: 'Upload a PDF',
          description: 'Drop your PDF file below. The AI will find any existing questions and create your quiz.',
          accept: 'application/pdf',
          hint: 'PDF files only'
        };
      case 'image':
        return {
          title: 'Upload Images',
          description: 'Drop photos or screenshots with questions. The AI will read them and create a quiz.',
          accept: 'image/jpeg,image/png,image/webp',
          hint: 'JPG, PNG, WEBP files'
        };
      case 'generate':
        return {
          title: 'Generate from Page',
          description: 'Upload a book page (PDF or Image). The AI will generate new questions based on the content.',
          accept: 'application/pdf,image/*',
          hint: 'Single PDF or Image file'
        };
    }
  };

  const tabInfo = getTabInfo();

  return (
    <div className="flex flex-col items-center justify-center text-center relative">
        <div className="flex justify-center border-b border-slate-700 mb-6 w-full -mt-6">
            <TabButton isActive={activeTab === 'pdf'} onClick={() => { setActiveTab('pdf'); setError(null); }} icon={<UploadIcon className="w-5 h-5" />}>
                Upload PDF
            </TabButton>
            <TabButton isActive={activeTab === 'image'} onClick={() => { setActiveTab('image'); setError(null); setImageFiles([]) }} icon={<ImageIcon className="w-5 h-5" />}>
                Upload Images
            </TabButton>
            <TabButton isActive={activeTab === 'generate'} onClick={() => { setActiveTab('generate'); setError(null); }} icon={<BookOpenIcon className="w-5 h-5" />}>
                Generate from Page
            </TabButton>
        </div>

      <h2 className="text-2xl font-semibold text-slate-100 mb-4">{tabInfo.title}</h2>
      <p className="text-slate-400 mb-6 max-w-lg">{tabInfo.description}</p>

      {isLoading ? renderStatus() : (
        <>
        <div className="mb-6 w-full max-w-xs">
            <label htmlFor="timer-input" className="block text-sm font-medium text-slate-300 mb-2 text-left">Quiz Timer</label>
            <div className="relative">
              <input 
                  type="number" id="timer-input" value={totalTimeInMinutes} onChange={handleTimerChange}
                  className="bg-slate-700 border border-slate-600 text-white text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block w-full p-2.5 pr-24"
                  min="0" placeholder="e.g., 10"
              />
              <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 text-sm pointer-events-none">total minutes</span>
            </div>
            <p className="text-xs text-slate-500 mt-1 text-left">Enter 0 for no timer.</p>
        </div>
        
        <div 
            className={`w-full p-8 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${isDragOver ? 'border-indigo-500 bg-slate-700/50' : 'border-slate-600 hover:border-indigo-600'}`}
            onDragOver={(e) => handleDragEvents(e, true)}
            onDragEnter={(e) => handleDragEvents(e, true)}
            onDragLeave={(e) => handleDragEvents(e, false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
        >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              accept={tabInfo.accept} 
              multiple={activeTab === 'image'}
              className="hidden" 
            />
            {activeTab === 'pdf' && <UploadIcon />}
            {activeTab === 'image' && <ImageIcon className="w-10 h-10 mx-auto text-slate-500" />}
            {activeTab === 'generate' && <BookOpenIcon className="w-10 h-10 mx-auto text-slate-500" />}
            
            <p className="mt-4 text-slate-300"><span className="font-semibold text-indigo-400">Click to upload</span> or drag and drop</p>
            <p className="text-xs text-slate-500 mt-1">{tabInfo.hint}</p>
        </div>
        
        {activeTab === 'image' && imageFiles.length > 0 && (
            <div className="mt-6 w-full text-left">
                <h3 className="font-semibold text-slate-300 mb-2">Selected Files ({imageFiles.length}):</h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4 p-2 rounded-lg border border-slate-700 max-h-48 overflow-y-auto">
                    {imagePreviews.map((previewUrl, index) => (
                        <div key={index} className="relative aspect-square bg-slate-700 rounded-md overflow-hidden">
                            <img src={previewUrl} alt={`Preview ${imageFiles[index].name}`} className="w-full h-full object-cover" />
                            <button 
                                onClick={() => handleRemoveImage(index)} 
                                className="absolute top-1 right-1 p-0.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors"
                                aria-label={`Remove image ${imageFiles[index].name}`}
                            >
                                <XIcon className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                </div>
                <button 
                    onClick={handleExtractFromImages} 
                    className="mt-4 w-full px-4 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors"
                >
                    Extract Quiz from Images
                </button>
            </div>
        )}
        </>
      )}

      {error && <p className="text-red-400 mt-4">{error}</p>}
    </div>
  );
};

export default FileUpload;