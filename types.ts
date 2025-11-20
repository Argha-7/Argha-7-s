
export interface QuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  topic?: string;
  difficulty?: Difficulty;
}

export enum Difficulty {
  EASY = "EASY",
  MEDIUM = "MEDIUM",
  HARD = "HARD",
}

export enum AppState {
  HOME,
  QUIZ_GENERATOR,
  QUIZ,
  RESULTS,
  LIVE_CONVERSATION,
}

export enum ProcessingStatus {
  IDLE = "idle",
  PARSING = "parsing",
  OCR = "ocr",
  GENERATING = "generating",
}

export interface UserAnswer {
  itemIndex: number;
  question: string;
  options: string[];
  chosenIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation?: string;
  topic?: string;
}

export interface QuizResult {
  answers: UserAnswer[];
  score: number;
  total: number;
  timeTaken: number; // in seconds
}

// Fix: Add TranscriptEntry interface for live conversation view transcript.
export interface TranscriptEntry {
  speaker: 'user' | 'model';
  text: string;
}

export interface GroundedSource {
  web?: {
    // Fix: Made uri and title optional to match the `GroundingChunkWeb` type from the Gemini API.
    uri?: string;
    title?: string;
  };
}

export interface GroundedResult {
  text: string;
  sources: GroundedSource[];
}

export interface PdfLayoutOptions {
  questionsPerPage: number;
  density: 'Comfortable' | 'Cozy' | 'Compact';
  columns: 1 | 2;
}
