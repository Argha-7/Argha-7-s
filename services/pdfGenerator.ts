
import { jsPDF } from 'jspdf';
// Fix: Import the 'UserAnswer' type to resolve the 'Cannot find name' error.
import { QuizResult, QuizItem, PdfLayoutOptions, UserAnswer } from '../types';

const densitySettings = {
    Comfortable: {
        qFontSize: 12,
        oFontSize: 10,
        expFontSize: 10,
        lineHeightFactor: 1.4,
        spacing: { q: 4, o: 2, block: 12, exp: 3 },
    },
    Cozy: {
        qFontSize: 11,
        oFontSize: 9,
        expFontSize: 9,
        lineHeightFactor: 1.3,
        spacing: { q: 3, o: 1.5, block: 10, exp: 2.5 },
    },
    Compact: {
        qFontSize: 10,
        oFontSize: 8,
        expFontSize: 8,
        lineHeightFactor: 1.25,
        spacing: { q: 2.5, o: 1, block: 8, exp: 2 },
    },
};

type DensitySetting = typeof densitySettings['Cozy'];

class PdfBuilder {
    doc: jsPDF;
    options: PdfLayoutOptions;
    settings: DensitySetting;
    
    yPositions: number[];
    currentColumn: number = 0;
    pageQuestionCount: number = 0;

    readonly PAGE_WIDTH = 210;
    readonly PAGE_HEIGHT = 297;
    readonly MARGIN = 15;
    readonly FOOTER_HEIGHT = 10;
    
    constructor(options: PdfLayoutOptions) {
        this.doc = new jsPDF({ unit: 'mm', format: 'a4' });
        this.options = options;
        this.settings = densitySettings[options.density];
        this.yPositions = new Array(options.columns).fill(this.MARGIN);
    }

    private getContentWidth(): number {
        const totalGutter = (this.options.columns - 1) * 10;
        return (this.PAGE_WIDTH - this.MARGIN * 2 - totalGutter) / this.options.columns;
    }

    private getColumnX(colIndex: number): number {
        return this.MARGIN + colIndex * (this.getContentWidth() + 10);
    }

    private addFooter(pageNumber: number) {
        this.doc.setFontSize(9);
        this.doc.setTextColor(150);
        this.doc.text(`Page ${pageNumber}`, this.PAGE_WIDTH - this.MARGIN, this.PAGE_HEIGHT - this.FOOTER_HEIGHT, { align: 'right' });
        this.doc.setTextColor(0);
    }

    private addPage() {
        const currentPage = (this.doc as any).internal.getNumberOfPages();
        this.addFooter(currentPage);
        this.doc.addPage();
        this.yPositions = new Array(this.options.columns).fill(this.MARGIN);
        this.currentColumn = 0;
        this.pageQuestionCount = 0;
    }
    
    private getWrappedHeight(text: string, fontSize: number, maxWidth: number): number {
        this.doc.setFontSize(fontSize);
        const lines = this.doc.splitTextToSize(text, maxWidth);
        return lines.length * fontSize * 0.352778 * this.settings.lineHeightFactor; // 0.35... converts pt to mm
    }

    private calculateQuestionBlockHeight(item: QuizItem): number {
        let totalHeight = 0;
        const contentWidth = this.getContentWidth();
        
        // Question height
        totalHeight += this.getWrappedHeight(`${item.question}`, this.settings.qFontSize, contentWidth);
        totalHeight += this.settings.spacing.q;

        // Options height
        item.options.forEach(option => {
            totalHeight += this.getWrappedHeight(option, this.settings.oFontSize, contentWidth - 5);
            totalHeight += this.settings.spacing.o;
        });
        
        // Explanation height
        if (item.explanation) {
            totalHeight += this.settings.spacing.exp;
            totalHeight += this.getWrappedHeight(`Explanation: ${item.explanation}`, this.settings.expFontSize, contentWidth);
        }
        
        totalHeight += this.settings.spacing.block;
        return totalHeight;
    }
    
    private drawQuestionBlock(item: QuizItem, index: number, answer?: UserAnswer) {
        const colX = this.getColumnX(this.currentColumn);
        const contentWidth = this.getContentWidth();
        let currentY = this.yPositions[this.currentColumn];

        // Question
        this.doc.setFontSize(this.settings.qFontSize);
        this.doc.setFont('helvetica', 'bold');
        const qLines = this.doc.splitTextToSize(`${index + 1}. ${item.question}`, contentWidth);
        this.doc.text(qLines, colX, currentY);
        currentY += this.getWrappedHeight(`${index + 1}. ${item.question}`, this.settings.qFontSize, contentWidth) + this.settings.spacing.q;

        // Options
        this.doc.setFont('helvetica', 'normal');
        this.doc.setFontSize(this.settings.oFontSize);
        item.options.forEach((option, optIndex) => {
            const isCorrect = optIndex === item.correctIndex;
            const isChosen = answer && optIndex === answer.chosenIndex;
            const originalColor = this.doc.getTextColor();

            if (isCorrect) this.doc.setTextColor(34, 197, 94);
            else if (isChosen && !isCorrect) this.doc.setTextColor(239, 68, 68);
            
            const optionText = `${String.fromCharCode(65 + optIndex)}. ${option}`;
            const oLines = this.doc.splitTextToSize(optionText, contentWidth - 5);
            this.doc.text(oLines, colX + 5, currentY);
            currentY += this.getWrappedHeight(optionText, this.settings.oFontSize, contentWidth - 5) + this.settings.spacing.o;

            this.doc.setTextColor(originalColor);
        });

        // Explanation
        if (item.explanation) {
            currentY += this.settings.spacing.exp;
            this.doc.setFontSize(this.settings.expFontSize);
            this.doc.setFont('helvetica', 'italic');
            const expText = `Explanation: ${item.explanation}`;
            const expLines = this.doc.splitTextToSize(expText, contentWidth);
            this.doc.text(expLines, colX, currentY);
            currentY += this.getWrappedHeight(expText, this.settings.expFontSize, contentWidth);
        }

        this.yPositions[this.currentColumn] = currentY + this.settings.spacing.block;
    }

    private addAnswerKey(items: QuizItem[]) {
        this.addPage();
        let yPos = this.MARGIN;

        this.doc.setFontSize(16);
        this.doc.text("Answer Key", this.PAGE_WIDTH / 2, yPos, { align: 'center' });
        yPos += 15;

        const col1X = this.MARGIN, col2X = 45, col3X = 85;
        const topicColWidth = this.PAGE_WIDTH - this.MARGIN - col3X;
        
        this.doc.setFontSize(11);
        this.doc.setFont('helvetica', 'bold');
        this.doc.text("Q#", col1X, yPos);
        this.doc.text("Correct Option", col2X, yPos);
        this.doc.text("Topic", col3X, yPos);
        yPos += 8;
        this.doc.line(this.MARGIN, yPos - 2, this.PAGE_WIDTH - this.MARGIN, yPos - 2);

        this.doc.setFont('helvetica', 'normal');
        this.doc.setFontSize(10);
        items.forEach((item, index) => {
            const topicLines = this.doc.splitTextToSize(item.topic || 'N/A', topicColWidth);
            const rowHeight = topicLines.length * 5 + 4;
            if (yPos + rowHeight > this.PAGE_HEIGHT - this.MARGIN) {
                this.addPage();
                yPos = this.MARGIN;
            }
            this.doc.text(`${index + 1}`, col1X, yPos + 5);
            this.doc.text(String.fromCharCode(65 + item.correctIndex), col2X, yPos + 5);
            this.doc.text(topicLines, col3X, yPos + 5);
            yPos += rowHeight;
            this.doc.setLineWidth(0.1);
            this.doc.line(this.MARGIN, yPos - 1, this.PAGE_WIDTH - this.MARGIN, yPos - 1);
        });
    }

    build(result: QuizResult, items: QuizItem[]) {
        this.doc.setFontSize(20);
        this.doc.text("Quiz Results & Explanations", this.PAGE_WIDTH / 2, this.yPositions[0], { align: 'center' });
        this.yPositions.fill(this.yPositions[0] + 15);

        items.forEach((item, index) => {
            // First, check if adding this question would exceed the per-page limit
            if (this.pageQuestionCount >= this.options.questionsPerPage) {
                this.addPage();
            }

            const blockHeight = this.calculateQuestionBlockHeight(item);

            // Check if the block fits in the current column
            if (this.yPositions[this.currentColumn] + blockHeight > this.PAGE_HEIGHT - this.MARGIN - this.FOOTER_HEIGHT) {
                // If it doesn't fit, move to the next column
                this.currentColumn++;
                
                // If we've run out of columns, start a new page
                if (this.currentColumn >= this.options.columns) {
                    this.addPage();
                }
            }
            
            const answer = result.answers.find(a => a.itemIndex === index);
            this.drawQuestionBlock(item, index, answer);
            this.pageQuestionCount++;
        });

        this.addAnswerKey(items);
        
        const finalPage = (this.doc as any).internal.getNumberOfPages();
        this.addFooter(finalPage);
    }
}

export const generateQuizPdf = async (result: QuizResult, items: QuizItem[], options: PdfLayoutOptions): Promise<void> => {
    try {
        const builder = new PdfBuilder(options);
        builder.build(result, items);
        builder.doc.save('quiz-results-with-explanations.pdf');
    } catch (error) {
        console.error("Error in PDF Builder:", error);
        throw new Error("Could not generate PDF. An internal error occurred.");
    }
};
