import React, { useEffect, useRef } from 'react';

declare global {
  interface Window {
    renderMathInElement?: (element: HTMLElement, options?: object) => void;
  }
}

interface MathTextProps {
  text: string;
  className?: string;
  isInline?: boolean;
}

const MathText: React.FC<MathTextProps> = ({ text, className, isInline = true }) => {
  // Fix: Changed the ref to be specific to HTMLDivElement to resolve the type error.
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && window.renderMathInElement) {
      ref.current.textContent = text;
      try {
        window.renderMathInElement(ref.current, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true },
          ],
          throwOnError: false,
        });
      } catch (error) {
        console.error("KaTeX rendering error:", error);
        // In case of error, just display the original text
        ref.current.textContent = text;
      }
    } else {
        if(ref.current) {
            ref.current.textContent = text;
        }
    }
  }, [text]);

  // Fix: To resolve the ref type incompatibility with dynamic tags (span/div),
  // we consistently render a <div> and control its layout via the CSS display property.
  // This is a more robust solution than type casting.
  return <div ref={ref} className={className} style={{ display: isInline ? 'inline' : 'block' }} />;
};

export default MathText;
