import React from 'react';

const GlobeIcon: React.FC<{className?: string}> = ({ className = "h-5 w-5" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3.75h.008v.008H12v-.008zM3 10.5a9 9 0 1118 0 9 9 0 01-18 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.25c.389 0 .766.029 1.132.084M2.25 12a12.034 12.034 0 00.084 1.132M13.132 2.334a12.034 12.034 0 011.132-.084m1.042 1.042a12.034 12.034 0 01.084 1.132M12 21.75c-.389 0-.766-.029-1.132-.084m-1.042-1.042a12.034 12.034 0 01-.084-1.132" />
    </svg>
);

export default GlobeIcon;