
import React, { useState, useEffect, useRef, useCallback } from 'react';
// Fix: `LiveSession` is not an exported member of `@google/genai`. It has been removed from the import.
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from "@google/genai";
import { encode, decode, decodeAudioData } from '../services/audioService';
import { TranscriptEntry } from '../types';
import Spinner from './Spinner';
import MicrophoneIcon from './icons/MicrophoneIcon';
import StopIcon from './icons/StopIcon';
import ChevronLeftIcon from './icons/ChevronLeftIcon';
import { handleApiError } from '../services/geminiService';

// Fix: A local `LiveSession` type is created by inferring it from the SDK to ensure type safety.
type LiveSession = Awaited<ReturnType<InstanceType<typeof GoogleGenAI>['live']['connect']>>;

interface LiveConversationViewProps {
    onGoHome: () => void;
}

const LiveConversationView: React.FC<LiveConversationViewProps> = ({ onGoHome }) => {
    const [isSessionActive, setIsSessionActive] = useState(false);
    const [status, setStatus] = useState<'IDLE' | 'CONNECTING' | 'LISTENING' | 'ERROR'>('IDLE');
    const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
    const transcriptEndRef = useRef<HTMLDivElement>(null);

    const sessionRef = useRef<LiveSession | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const nextStartTimeRef = useRef(0);
    const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
    
    const currentInputTranscriptionRef = useRef('');
    const currentOutputTranscriptionRef = useRef('');

    const scrollToBottom = () => {
        transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(scrollToBottom, [transcript]);
    
    const stopSession = useCallback(async () => {
        if (sessionRef.current) {
            await sessionRef.current.close();
            sessionRef.current = null;
        }

        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (mediaStreamSourceRef.current) {
            mediaStreamSourceRef.current.disconnect();
            mediaStreamSourceRef.current = null;
        }

        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
            await inputAudioContextRef.current.close();
        }
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
            await outputAudioContextRef.current.close();
        }

        audioSourcesRef.current.forEach(source => source.stop());
        audioSourcesRef.current.clear();

        setIsSessionActive(false);
        setStatus('IDLE');
    }, []);

    useEffect(() => {
        return () => {
            stopSession();
        };
    }, [stopSession]);
    
    const startSession = async () => {
        setStatus('CONNECTING');
        setTranscript([]);

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            
            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        setStatus('LISTENING');
                        setIsSessionActive(true);
                        
                        const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
                        mediaStreamSourceRef.current = source;
                        
                        const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = scriptProcessor;

                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob: Blob = {
                                data: encode(new Int16Array(inputData.map(x => x * 32768)).buffer),
                                mimeType: 'audio/pcm;rate=16000',
                            };
                            sessionPromise.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContextRef.current!.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        if (message.serverContent?.outputTranscription) {
                            currentOutputTranscriptionRef.current += message.serverContent.outputTranscription.text;
                        }
                        if (message.serverContent?.inputTranscription) {
                            currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
                        }
                        if (message.serverContent?.turnComplete) {
                            const fullInput = currentInputTranscriptionRef.current.trim();
                            const fullOutput = currentOutputTranscriptionRef.current.trim();
                            
                            setTranscript(prev => {
                                const newTranscript = [...prev];
                                if(fullInput) newTranscript.push({ speaker: 'user', text: fullInput });
                                if(fullOutput) newTranscript.push({ speaker: 'model', text: fullOutput });
                                return newTranscript;
                            });
                            
                            currentInputTranscriptionRef.current = '';
                            currentOutputTranscriptionRef.current = '';
                        }

                        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                        if (base64Audio) {
                            const outputContext = outputAudioContextRef.current!;
                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputContext.currentTime);
                            const audioBuffer = await decodeAudioData(decode(base64Audio), outputContext, 24000, 1);
                            const source = outputContext.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputContext.destination);
                            
                            source.addEventListener('ended', () => {
                                audioSourcesRef.current.delete(source);
                            });
                            
                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += audioBuffer.duration;
                            audioSourcesRef.current.add(source);
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Session Error:', e);
                        setStatus('ERROR');
                        stopSession();
                    },
                    onclose: (e: CloseEvent) => {
                        stopSession();
                    },
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                },
            });
            sessionRef.current = await sessionPromise;
        } catch (error: any) {
            console.error('Failed to start session:', error);
            handleApiError(error);
            setStatus('ERROR');
            setIsSessionActive(false);
        }
    };

    const handleToggleSession = () => {
        if (isSessionActive) {
            stopSession();
        } else {
            startSession();
        }
    };

    const getStatusText = () => {
        switch (status) {
            case 'CONNECTING': return 'Connecting to Gemini...';
            case 'LISTENING': return 'Listening... Speak now.';
            case 'ERROR': return 'An error occurred. Please try again.';
            default: return 'Start a conversation with Gemini Live.';
        }
    }

    return (
        <div className="flex flex-col h-full relative">
            <button onClick={onGoHome} className="absolute top-0 left-0 -mt-2 -ml-4 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-full text-sm flex items-center gap-2 transition-colors">
                <ChevronLeftIcon /> Home
            </button>
            <div className="flex-grow bg-slate-900/50 rounded-lg p-4 overflow-y-auto mb-4 min-h-[30vh]">
                {transcript.length === 0 && (
                    <div className="flex items-center justify-center h-full text-slate-500">
                        {status === 'IDLE' ? 'Press start to begin conversation.' : getStatusText()}
                    </div>
                )}
                <div className="space-y-4">
                    {transcript.map((entry, index) => (
                        <div key={index} className={`flex ${entry.speaker === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] p-3 rounded-xl ${entry.speaker === 'user' ? 'bg-indigo-600' : 'bg-slate-600'}`}>
                                <p className="text-white">{entry.text}</p>
                            </div>
                        </div>
                    ))}
                </div>
                <div ref={transcriptEndRef} />
            </div>
            <div className="flex flex-col items-center justify-center">
                <button 
                    onClick={handleToggleSession} 
                    disabled={status === 'CONNECTING'}
                    className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 text-white
                        ${isSessionActive ? 'bg-red-600 hover:bg-red-500' : 'bg-indigo-600 hover:bg-indigo-500'}
                        ${status === 'CONNECTING' ? 'bg-slate-500 cursor-not-allowed' : ''}`
                    }
                >
                    {status === 'CONNECTING' ? <Spinner /> : isSessionActive ? <StopIcon className="w-8 h-8"/> : <MicrophoneIcon className="w-8 h-8"/>}
                </button>
                <p className="text-slate-400 mt-4 h-5">{status !== 'IDLE' && getStatusText()}</p>
            </div>
        </div>
    );
};

export default LiveConversationView;