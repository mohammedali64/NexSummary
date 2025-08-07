import React, { useState, useEffect } from 'react';
import 'tailwindcss';
import { motion } from 'framer-motion';
import axios from 'axios';
import { FiUpload, FiX, FiDownload, FiVolume2, FiMoon, FiSun, FiCopy } from 'react-icons/fi';

const SUPPORTED_LANGUAGES = {
    en: 'English',
    hi: 'Hindi',
    kn: 'Kannada',
};

function App() {
    const [inputText, setInputText] = useState('');
    const [translatedInput, setTranslatedInput] = useState('');
    const [summary, setSummary] = useState('Enter text to summarize');
    const [originalSummary, setOriginalSummary] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [methodUsed, setMethodUsed] = useState(null);
    const [numSentences, setNumSentences] = useState(null);
    const [pdfInfo, setPdfInfo] = useState(null);
    const [isPdfProcessing, setIsPdfProcessing] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [inputLanguage, setInputLanguage] = useState('en');
    const [originalLanguage, setOriginalLanguage] = useState('en');
    const [displayLanguage, setDisplayLanguage] = useState('en');
    const [lastReadSummary, setLastReadSummary] = useState('');
    const [useChunking, setUseChunking] = useState(false);
    const [themeMode, setThemeMode] = useState('day');

    useEffect(() => {
        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500&family=Noto+Sans+Kannada&family=Noto+Sans+Devanagari&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);

        return () => {
            if (window.speechSynthesis) {
                window.speechSynthesis.cancel();
            }
            if (window.currentAudio) {
                window.currentAudio.pause();
                window.currentAudio = null;
            }
            document.head.removeChild(link);
        };
    }, []);

    const toggleTheme = () => {
        setThemeMode(themeMode === 'day' ? 'night' : 'day');
    };

    const getSummaryBackgroundStyle = () => {
        const baseStyles = {
            position: 'relative',
            zIndex: 1,
            fontFamily: displayLanguage === 'kn' ? 'Noto Sans Kannada, sans-serif' : displayLanguage === 'hi' ? 'Noto Sans Devanagari, sans-serif' : 'Roboto, sans-serif',
            fontWeight: themeMode === 'night' ? 500 : 400,
        };

        return {
            ...baseStyles,
            background: themeMode === 'night'
                ? 'linear-gradient(to bottom, rgba(30, 41, 59, 0.95), rgba(15, 23, 42, 0.95))'
                : 'linear-gradient(to bottom, rgba(255, 255, 255, 0.95), rgba(241, 245, 249, 0.95))',
            color: themeMode === 'night' ? '#F1F5F9' : '#1E293B',
        };
    };

    const handlePdfUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 10 * 1024 * 1024) {
            setSummary('File too large (max 10MB)');
            return;
        }

        setIsPdfProcessing(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await axios.post('http://localhost:5000/process-pdf', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const normalizedText = response.data.text
                .replace(/\n+/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

            setInputText(normalizedText);
            setPdfInfo(response.data.metadata);
            setInputLanguage(response.data.language || 'en');
            setOriginalLanguage(response.data.language || 'en');
            setDisplayLanguage(response.data.language || 'en');
            setSummary('Enter text to summarize');
            setTranslatedInput('');
        } catch (error) {
            console.error('PDF processing error:', error);
            setSummary('Failed to process PDF. Please try again or check server status.');
        } finally {
            setIsPdfProcessing(false);
        }
    };

    const handleSummarize = async (method, chunking = false) => {
        if (!inputText.trim() || inputText.split(' ').length < 50) {
            setSummary('Please enter at least 50 words of text');
            return;
        }

        setIsLoading(true);
        setMethodUsed(method);
        setNumSentences(null);
        setUseChunking(chunking);
        setSummary('Generating summary...');

        try {
            const response = await axios.post('http://localhost:5000/summarize', {
                text: inputText,
                method: method,
                num_sentences: 3,
                use_chunking: chunking,
            });

            let formattedSummary;
            if (method === 'textrank' && response.data.original_language === 'en') {
                const sentences = response.data.summary
                    .split(/(?<=[.!?])\s+/)
                    .filter((s) => s.trim())
                    .map((s) => s.trim());
                formattedSummary = sentences.map((s) => '- ' + s).join('\n');
            } else {
                formattedSummary = response.data.summary
                    .replace(/\n+/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim();
            }

            if (method === 'bart' && formattedSummary.length < 100) {
                alert('Summary is too short. Try enabling chunking or check input text.');
                setSummary('Error: Incomplete summary generated. Try enabling chunking.');
                setIsLoading(false);
                return;
            }

            setOriginalSummary(formattedSummary);
            setSummary(formattedSummary);
            setInputLanguage('en');
            setDisplayLanguage('en');
            setNumSentences(response.data.num_sentences);
            setOriginalLanguage(response.data.original_language || 'en');
            setTranslatedInput(response.data.translated_text || '');
        } catch (error) {
            console.error('Error summarizing text:', error);
            const errorMessage = error.response?.data?.error || error.message || 'Failed to generate summary';
            setSummary(`Error: ${errorMessage}. Try enabling chunking or check input length.`);
        } finally {
            setIsLoading(false);
        }
    };

    const handleLanguageChange = async (targetLang) => {
        if (
            !originalSummary ||
            originalSummary === 'Enter text to summarize' ||
            originalSummary.startsWith('Generating') ||
            originalSummary.startsWith('Error')
        ) {
            setSummary(originalSummary || 'Enter text to summarize');
            setDisplayLanguage(targetLang);
            return;
        }

        if (targetLang === 'en') {
            setSummary(originalSummary);
            setDisplayLanguage(targetLang);
            return;
        }

        try {
            const textToTranslate = originalSummary.replace(/- /g, '').replace(/\n/g, ' ').trim();
            const response = await axios.post('http://localhost:5000/translate', {
                text: textToTranslate,
                source_lang: 'en',
                target_lang: targetLang,
            });

            const translatedText = response.data.translated_text;
            if (!translatedText || translatedText.trim() === '') {
                alert('Translation resulted in empty text. Please try a different language or check the input.');
                setSummary(originalSummary);
                setDisplayLanguage('en');
                return;
            }

            const formattedTranslatedText = translatedText.replace(/([.!?])\s+/g, '$1\n\n').trim();
            setSummary(formattedTranslatedText);
            setDisplayLanguage(targetLang);
        } catch (error) {
            console.error('Translation error:', error);
            const errorMessage = error.response?.data?.error || error.message || 'Failed to translate summary';
            alert(`Failed to translate to ${SUPPORTED_LANGUAGES[targetLang]}: ${errorMessage}`);
            setSummary(originalSummary);
            setDisplayLanguage('en');
        }
    };

    const downloadSummary = async () => {
        if (
            !summary ||
            summary === 'Enter text to summarize' ||
            summary.startsWith('Generating') ||
            summary.startsWith('Error')
        )
            return;

        if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
        }
        if (window.currentAudio) {
            window.currentAudio.pause();
            window.currentAudio = null;
            setIsSpeaking(false);
        }

        try {
            const pdfSummary =
                methodUsed === 'textrank' && originalLanguage === 'en'
                    ? summary.replace(/- /g, '').replace(/\n/g, ' ')
                    : summary;

            const response = await axios.post(
                'http://localhost:5000/download-summary',
                {
                    summary: pdfSummary,
                    method: methodUsed || 'unknown',
                    num_sentences: numSentences || 3,
                    language: displayLanguage,
                },
                {
                    responseType: 'blob',
                    timeout: 10000,
                }
            );

            if (response.status !== 200) {
                throw new Error(`Server returned status: ${response.status}`);
            }

            const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `summary_${methodUsed || 'unknown'}_${displayLanguage}.pdf`);
            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                document.body.removeChild(link);
                window.URL.revokeObjectURL(url);
            }, 100);
        } catch (error) {
            console.error('Download failed:', error.message, error.response?.data);
            alert(`Failed to download PDF: ${error.response?.data?.error || error.message}`);
        }
    };

    const readSummary = async () => {
        if (
            !summary ||
            summary === 'Enter text to summarize' ||
            summary.startsWith('Generating') ||
            summary.startsWith('Error')
        )
            return;

        if (isSpeaking) {
            if (displayLanguage === 'en') {
                window.speechSynthesis.cancel();
                setIsSpeaking(false);
                setLastReadSummary('');
            } else {
                if (window.currentAudio) {
                    window.currentAudio.pause();
                    window.currentAudio.currentTime = 0;
                }
                setIsSpeaking(false);
                setLastReadSummary('');
            }
            return;
        }

        let textToRead =
            methodUsed === 'textrank' && originalLanguage === 'en'
                ? summary.replace(/- /g, '')
                : summary;

        if (lastReadSummary === `${textToRead}_${displayLanguage}`) {
            console.log('Skipping redundant TTS call');
            return;
        }

        const playAudio = (blob, type = 'audio/wav') => {
            const audioBlob = new Blob([blob], { type });
            const audioUrl = window.URL.createObjectURL(audioBlob);
            const audio = new Audio(audioUrl);
            audio.onplay = () => setIsSpeaking(true);
            audio.onended = () => {
                setIsSpeaking(false);
                setLastReadSummary(`${textToRead}_${displayLanguage}`);
                window.URL.revokeObjectURL(audioUrl);
                window.currentAudio = null;
            };
            audio.onerror = () => {
                setIsSpeaking(false);
                window.URL.revokeObjectURL(audioUrl);
                window.currentAudio = null;
                alert('Failed to play audio.');
            };
            window.currentAudio = audio;
            audio.play();
        };

        if (displayLanguage === 'kn' || displayLanguage === 'hi') {
            try {
                console.log(`Requesting TTS for ${displayLanguage}, characters: ${textToRead.length}`);
                const response = await axios.post(
                    'http://localhost:5000/tts',
                    {
                        text: textToRead,
                        language: displayLanguage,
                    },
                    { responseType: 'blob' }
                );
                playAudio(response.data, 'audio/wav');
            } catch (error) {
                console.error('TTS error:', error);
                alert(`${displayLanguage === 'kn' ? 'Kannada' : 'Hindi'} TTS failed. Try English.`);
                setIsSpeaking(false);
            }
        } else {
            const utterance = new SpeechSynthesisUtterance(textToRead);
            utterance.lang = 'en-US';
            utterance.volume = 1;
            utterance.rate = 1;
            utterance.pitch = 1;

            const voices = window.speechSynthesis.getVoices();
            const matchingVoice = voices.find((voice) => voice.lang.includes('en'));
            if (matchingVoice) {
                utterance.voice = matchingVoice;
            }

            utterance.onstart = () => setIsSpeaking(true);
            utterance.onend = () => {
                setIsSpeaking(false);
                setLastReadSummary(`${textToRead}_${displayLanguage}`);
            };
            utterance.onerror = (event) => {
                if (event.error !== 'interrupted') {
                    console.error('Speech error:', event.error);
                    setIsSpeaking(false);
                    alert(`Text-to-speech failed: ${event.error}. Try a different language or browser.`);
                } else {
                    setIsSpeaking(false);
                }
            };

            window.speechSynthesis.speak(utterance);
        }
    };

    const [copied, setCopied] = useState(false);

    const copySummary = async () => {
        if (!summary || summary === 'Enter text to summarize' || summary.startsWith('Generating') || summary.startsWith('Error'))
            return;

        try {
            const textToCopy = methodUsed === 'textrank' && originalLanguage === 'en'
                ? summary.replace(/- /g, '').replace(/\n/g, ' ')
                : summary;

            await navigator.clipboard.writeText(textToCopy);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            console.error('Failed to copy summary:', error);
        }
    };

    return (
        <>
            <style>
                {`
                    :root {
                        --primary-accent: #3B82F6;
                        --secondary-accent: #F472B6;
                        --dark-bg: #1E293B;
                        --light-bg: #F1F5F9;
                        --metallic-gold: #D4AF37;
                        --transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                    }

                    [data-theme='night'] {
                        --primary-accent: #60A5FA;
                        --secondary-accent: #F9A8D4;
                        --dark-bg: #0F172A;
                        --light-bg: #334155;
                    }

                    .glass {
                        background: rgba(255, 255, 255, 0.08);
                        backdrop-filter: blur(20px);
                        border: 1px solid rgba(255, 255, 255, 0.15);
                        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.15);
                    }

                    .subtle-glow {
                        box-shadow: 0 0 8px rgba(59, 130, 246, 0.3), 0 0 16px rgba(59, 130, 246, 0.1);
                    }

                    @keyframes wave-pulse {
                        0%, 100% { transform: scaleY(0.4); opacity: 0.6; }
                        50% { transform: scaleY(1); opacity: 1; }
                    }

                    @keyframes gradient-flow {
                        0% { background-position: 0% 50%; }
                        50% { background-position: 100% 50%; }
                        100% { background-position: 0% 50%; }
                    }

                    @keyframes letter-spacing {
                        0% { letter-spacing: -0.05em; opacity: 0; }
                        100% { letter-spacing: 0.02em; opacity: 1; }
                    }

                    @keyframes fade-slide {
                        0% { transform: translateY(20px); opacity: 0; }
                        100% { transform: translateY(0); opacity: 1; }
                    }

                    @keyframes bounce {
                        0%, 100% { transform: scale3d(1, 1, 1); }
                        50% { transform: scale3d(1.08, 1.08, 1.08); }
                    }

                    .animate-wave-pulse {
                        animation: wave-pulse 1.2s infinite ease-in-out;
                    }

                    .gradient-flow {
                        background-size: 250% 250%;
                        animation: gradient-flow 8s ease infinite;
                    }

                    .letter-spacing {
                        animation: letter-spacing 0.8s ease-out forwards;
                    }

                    .fade-slide {
                        animation: fade-slide 0.7s ease-out forwards;
                    }

                    .animate-bounce {
                        animation: bounce 0.6s ease-in-out infinite;
                    }

                    button {
                        position: relative;
                        overflow: hidden;
                        transition: var(--transition);
                    }

                    button::before {
                        content: '';
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        width: 300%;
                        height: 300%;
                        background: radial-gradient(circle, rgba(255, 255, 255, 0.25), transparent);
                        transform: translate(-50%, -50%) scale(0);
                        transition: transform 0.5s ease;
                        border-radius: 50%;
                    }

                    button:hover::before {
                        transform: translate(-50%, -50%) scale(1);
                    }

                    input:focus, textarea:focus, select:focus {
                        box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.25);
                        border-color: var(--primary-accent);
                        transition: var(--transition);
                    }

                    .wave-loader {
                        display: flex;
                        gap: 4px;
                        align-items: center;
                        justify-content: center;
                    }

                    .wave-loader span {
                        width: 6px;
                        height: 24px;
                        background: var(--primary-accent);
                        border-radius: 3px;
                        transform-origin: center;
                    }

                    .wave-loader span:nth-child(1) { animation-delay: 0s; }
                    .wave-loader span:nth-child(2) { animation-delay: 0.2s; }
                    .wave-loader span:nth-child(3) { animation-delay: 0.4s; }
                    .wave-loader span:nth-child(4) { animation-delay: 0.6s; }

                    ::-webkit-scrollbar {
                        width: 8px;
                    }

                    ::-webkit-scrollbar-track {
                        background: var(--light-bg);
                    }

                    ::-webkit-scrollbar-thumb {
                        background: var(--primary-accent);
                        border-radius: 4px;
                    }

                    ::-webkit-scrollbar-thumb:hover {
                        background: var(--secondary-accent);
                    }

                    @media (max-width: 768px) {
                        .text-6xl { font-size: 2.5rem; }
                        .text-5xl { font-size: 2rem; }
                        .text-4xl { font-size: 1.75rem; }
                        .min-h-[320px] { min-height: 200px; }
                    }

                    /* Background image for the main container */
                    .main-container {
                        background-image: url('/language.webp');
                        background-size: cover;
                        background-position: center;
                        background-repeat: no-repeat;
                        background-attachment: fixed;
                        position: relative;
                    }

                    /* Semi-transparent overlay to ensure text readability */
                    .main-container::before {
                        content: '';
                        position: absolute;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        background: ${themeMode === 'night'
                            ? 'rgba(15, 23, 42, 0.7)'
                            : 'rgba(241, 245, 249, 0.7)'};
                        z-index: 0;
                    }

                    /* Ensure content is above the overlay */
                    .main-container > * {
                        position: relative;
                        z-index: 1;
                    }
                `}
            </style>
            <div
                data-theme={themeMode}
                className={`main-container min-h-screen font-roboto transition-all duration-800 ${
                    themeMode === 'night'
                        ? 'bg-gradient-to-br from-slate-900 via-blue-950 to-gray-900 text-gray-100'
                        : 'bg-gradient-to-br from-blue-50 via-gray-50 to-pink-50 text-gray-900'
                } overflow-x-hidden`}
            >
                <motion.nav
                    initial={{ y: -100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className={`fixed top-0 w-full py-4 z-30 glass subtle-glow ${
                        themeMode === 'night' ? 'text-gray-100' : 'text-gray-900'
                    }`}
                >
                    <div className="container mx-auto px-6 flex items-center justify-between">
                        <motion.a
                            href="/"
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.6, delay: 0.2 }}
                            className={`text-3xl font-extrabold text-transparent bg-clip-text gradient-flow letter-spacing ${
                                themeMode === 'night'
                                    ? 'bg-gradient-to-r from-blue-400 via-metallic-gold to-pink-400'
                                    : 'bg-gradient-to-r from-blue-600 via-metallic-gold to-pink-600'
                            }`}
                        >
                            NexSummary
                        </motion.a>
                        <div className="flex items-center space-x-6">
                            <motion.a
                                href="#summarization"
                                whileHover={{ y: -2, color: themeMode === 'night' ? '#60A5FA' : '#3B82F6' }}
                                className={`font-medium transition-all duration-300 letter-spacing ${
                                    themeMode === 'night' ? 'text-gray-200' : 'text-gray-700'
                                }`}
                            >
                                Summarization
                            </motion.a>
                            <motion.button
                                whileHover={{ scale: 1.1, rotate: 5 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={toggleTheme}
                                className={`p-2 rounded-full glass subtle-glow ${
                                    themeMode === 'night' ? 'bg-blue-400/20 text-gray-100' : 'bg-blue-100/20 text-blue-600'
                                } transition-all duration-400`}
                                aria-label={themeMode === 'night' ? 'Switch to day mode' : 'Switch to night mode'}
                            >
                                <motion.span
                                    animate={{ rotate: themeMode === 'night' ? 360 : 0 }}
                                    transition={{ duration: 0.6 }}
                                >
                                    {themeMode === 'night' ? <FiSun size={20} /> : <FiMoon size={20} />}
                                </motion.span>
                            </motion.button>
                        </div>
                    </div>
                </motion.nav>

                <motion.section
                    initial={{ opacity: 0, y: 50 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1, delay: 0.3 }}
                    className="pt-40 pb-16 text-center"
                >
                    <motion.h1
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.7, delay: 0.4 }}
                        className={`text-6xl font-extrabold text-transparent bg-clip-text gradient-flow letter-spacing ${
                            themeMode === 'night'
                                ? 'bg-gradient-to-r from-blue-400 via-metallic-gold to-pink-400'
                                : 'bg-gradient-to-r from-blue-600 via-metallic-gold to-pink-600'
                        }`}
                    >
                        NexSummary
                    </motion.h1>
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, delay: 0.5 }}
                        className={`text-xl mt-4 max-w-2xl mx-auto leading-relaxed fade-slide ${
                            themeMode === 'night' ? 'text-gray-300' : 'text-gray-600'
                        }`}
                    >
                        Craft concise summaries from PDFs and text with effortless elegance
                    </motion.p>
                </motion.section>

                <section id="summarization" className="container mx-auto px-6 pb-20">
                    <motion.div
                        initial={{ y: 50, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, delay: 0.4 }}
                        className={`rounded-3xl shadow-xl p-10 lg:p-14 max-w-6xl mx-auto border glass subtle-glow ${
                            themeMode === 'night' ? 'border-slate-700/50 text-gray-100' : 'border-gray-100/50 text-gray-900'
                        } mt-12`}
                    >
                        <motion.h1
                            initial={{ opacity: 0, x: -30 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.6, delay: 0.5 }}
                            className={`text-5xl font-bold mb-10 text-center bg-clip-text text-transparent gradient-flow letter-spacing ${
                                themeMode === 'night'
                                    ? 'bg-gradient-to-r from-pink-400 via-metallic-gold to-blue-400'
                                    : 'bg-gradient-to-r from-pink-600 via-metallic-gold to-blue-600'
                            }`}
                        >
                            Summarize with Elegance
                        </motion.h1>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                            <motion.div className="space-y-8">
                                <h2
                                    className={`text-3xl font-semibold letter-spacing ${
                                        themeMode === 'night' ? 'text-gray-100' : 'text-gray-800'
                                    }`}
                                >
                                    Input Your Content
                                </h2>

                                <motion.div whileHover={{ scale: 1.02 }} className="relative group">
                                    <label
                                        className={`flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-2xl cursor-pointer transition-all duration-400 glass subtle-glow ${
                                            themeMode === 'night'
                                                ? 'border-slate-600 hover:border-blue-400'
                                                : 'border-gray-200 hover:border-blue-500'
                                        }`}
                                    >
                                        <motion.div
                                            animate={isPdfProcessing ? { scale: [1, 1.1, 1] } : { scale: 1 }}
                                            transition={{ duration: 0.5, repeat: isPdfProcessing ? Infinity : 0 }}
                                        >
                                            <FiUpload
                                                className={`w-10 h-10 mb-3 ${
                                                    isPdfProcessing
                                                        ? 'text-gray-400'
                                                        : themeMode === 'night'
                                                        ? 'text-gray-400 group-hover:text-blue-400'
                                                        : 'text-gray-400 group-hover:text-blue-500'
                                                }`}
                                            />
                                        </motion.div>
                                        <span
                                            className={`text-lg font-medium letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-200' : 'text-gray-700'
                                            }`}
                                        >
                                            {isPdfProcessing ? 'Processing PDF...' : 'Upload PDF'}
                                        </span>
                                        <span
                                            className={`text-sm letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-400' : 'text-gray-500'
                                            } mt-2`}
                                        >
                                            {pdfInfo ? 'PDF loaded!' : 'Max 10MB'}
                                        </span>
                                        <input
                                            type="file"
                                            accept=".pdf"
                                            onChange={handlePdfUpload}
                                            className="hidden"
                                            disabled={isPdfProcessing}
                                        />
                                    </label>
                                    {pdfInfo && (
                                        <motion.button
                                            whileHover={{ scale: 1.2, rotate: 45 }}
                                            whileTap={{ scale: 0.9 }}
                                            onClick={() => {
                                                setPdfInfo(null);
                                                setInputText('');
                                                setTranslatedInput('');
                                                setSummary('Enter text to summarize');
                                                setInputLanguage('en');
                                                setOriginalLanguage('en');
                                                setDisplayLanguage('en');
                                                setMethodUsed(null);
                                                setNumSentences(null);
                                            }}
                                            className={`absolute top-4 right-4 rounded-full p-2 transition-all duration-400 glass subtle-glow ${
                                                themeMode === 'night'
                                                    ? 'bg-red-400/30 text-gray-100 hover:bg-red-400'
                                                    : 'bg-red-500/30 text-gray-900 hover:bg-red-500'
                                            }`}
                                            aria-label="Remove PDF"
                                        >
                                            <FiX size={16} />
                                        </motion.button>
                                    )}
                                </motion.div>

                                {pdfInfo && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.5 }}
                                        className={`p-6 rounded-2xl glass subtle-glow ${
                                            themeMode === 'night' ? 'bg-slate-700/80' : 'bg-blue-50/80'
                                        }`}
                                    >
                                        <h3
                                            className={`text-lg font-bold letter-spacing ${
                                                themeMode === 'night' ? 'text-blue-300' : 'text-blue-700'
                                            }`}
                                        >
                                            PDF Information
                                        </h3>
                                        <p
                                            className={`mt-2 letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-300' : 'text-gray-800'
                                            }`}
                                        >
                                            <span className="font-medium">Title:</span> {pdfInfo.title}
                                        </p>
                                        <p
                                            className={`letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-300' : 'text-gray-800'
                                            }`}
                                        >
                                            <span className="font-medium">Pages:</span> {pdfInfo.pages}
                                        </p>
                                        <p
                                            className={`letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-300' : 'text-gray-800'
                                            }`}
                                        >
                                            <span className="font-medium">Author:</span> {pdfInfo.author}
                                        </p>
                                        <p
                                            className={`letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-300' : 'text-gray-800'
                                            }`}
                                        >
                                            <span className="font-medium">Language:</span>{' '}
                                            {SUPPORTED_LANGUAGES[originalLanguage]}
                                        </p>
                                    </motion.div>
                                )}

                                <div>
                                    <label
                                        className={`block text-lg font-medium mb-3 letter-spacing ${
                                            themeMode === 'night' ? 'text-gray-200' : 'text-gray-700'
                                        }`}
                                    >
                                        Enter Text
                                    </label>
                                    <motion.textarea
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ duration: 0.5 }}
                                        className={`w-full p-5 border rounded-2xl focus:outline-none focus:ring-4 transition-all duration-400 placeholder-gray-400 min-h-[220px] leading-relaxed glass subtle-glow ${
                                            themeMode === 'night'
                                                ? 'bg-slate-700/80 border-slate-600 text-gray-100 focus:ring-blue-500/50'
                                                : 'bg-white/80 border-gray-200 text-gray-900 focus:ring-blue-400/50'
                                        }`}
                                        placeholder={`Paste your ${SUPPORTED_LANGUAGES[inputLanguage]} text here...`}
                                        value={inputText}
                                        onChange={(e) => setInputText(e.target.value)}
                                        rows="8"
                                    />
                                </div>

                                {translatedInput && (
                                    <div>
                                        <label
                                            className={`block text-lg font-medium mb-3 letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-200' : 'text-gray-700'
                                            }`}
                                        >
                                            Translated English Input
                                        </label>
                                        <motion.textarea
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            transition={{ duration: 0.5 }}
                                            className={`w-full p-5 border rounded-2xl focus:outline-none focus:ring-4 transition-all duration-400 min-h-[120px] leading-relaxed glass subtle-glow ${
                                                themeMode === 'night'
                                                    ? 'bg-slate-700/80 border-slate-600 text-gray-100 focus:ring-blue-500/50'
                                                    : 'bg-white/80 border-gray-200 text-gray-900 focus:ring-blue-400/50'
                                            }`}
                                            value={translatedInput}
                                            readOnly
                                            rows="4"
                                        />
                                    </div>
                                )}

                                <motion.div
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    className="flex space-x-4"
                                >
                                    <motion.button
                                        whileHover={{ scale: 1.05, boxShadow: '0 10px 20px rgba(0, 0, 0, 0.2)' }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={() => handleSummarize('bart', true)}
                                        disabled={isLoading}
                                        className={`flex-1 p-5 rounded-2xl shadow-lg text-lg font-medium transition-all duration-400 ${
                                            isLoading && methodUsed === 'bart' && useChunking ? 'animate-bounce' : ''
                                        } ${
                                            themeMode === 'night'
                                                ? 'bg-green-500 text-gray-100 hover:bg-blue-700'
                                                : 'bg-green-500 text-white hover:bg-blue-600'
                                        } ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    >
                                        {isLoading && methodUsed === 'bart' && useChunking ? (
                                            <motion.div
                                                className="wave-loader"
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                transition={{ duration: 0.5 }}
                                            >
                                                <span className="animate-wave-pulse"></span>
                                                <span className="animate-wave-pulse"></span>
                                                <span className="animate-wave-pulse"></span>
                                                <span className="animate-wave-pulse"></span>
                                            </motion.div>
                                        ) : (
                                            'Summarize'
                                        )}
                                    </motion.button>
                                </motion.div>
                                {(originalLanguage !== 'en' || inputLanguage !== 'en') && (
                                    <p
                                        className={`text-sm leading-relaxed letter-spacing ${
                                            themeMode === 'night' ? 'text-gray-400' : 'text-gray-500'
                                        }`}
                                    >
                                        Non-English inputs are translated to English for BART summarization. TextRank
                                        requires English input or translation.
                                    </p>
                                )}
                            </motion.div>

                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                whileInView={{ opacity: 1, scale: 1 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.8, delay: 0.4 }}
                                className="space-y-8"
                            >
                                <div className="flex justify-between items-center flex-wrap gap-4">
                                    <motion.h1
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ duration: 0.5 }}
                                        className={`text-4xl font-bold letter-spacing ${
                                            themeMode === 'night' ? 'text-gray-100' : 'text-gray-800'
                                        }`}
                                    >
                                        Your Summary
                                    </motion.h1>
                                    <div className="flex items-center space-x-3">
                                        <label
                                            htmlFor="language-select"
                                            className={`text-sm font-medium letter-spacing ${
                                                themeMode === 'night' ? 'text-gray-200' : 'text-gray-700'
                                            }`}
                                        >
                                            Language:
                                        </label>
                                        <motion.select
                                            id="language-select"
                                            value={displayLanguage}
                                            onChange={(e) => handleLanguageChange(e.target.value)}
                                            whileHover={{ scale: 1.05 }}
                                            className={`p-3 border rounded-xl focus:outline-none focus:ring-2 text-sm glass subtle-glow ${
                                                themeMode === 'night'
                                                    ? 'bg-slate-700/80 border-slate-600 text-gray-200 focus:ring-blue-400'
                                                    : 'bg-white/80 border-gray-200 text-gray-900 focus:ring-blue-500'
                                            }`}
                                        >
                                            <option
                                                value="en"
                                                className={`${themeMode === 'night' ? 'text-gray-900' : 'text-black'}`}
                                            >
                                                English
                                            </option>
                                            <option
                                                value="hi"
                                                className={`${themeMode === 'night' ? 'text-gray-900' : 'text-black'}`}
                                            >
                                                Hindi
                                            </option>
                                            <option
                                                value="kn"
                                                className={`${themeMode === 'night' ? 'text-gray-900' : 'text-black'}`}
                                            >
                                                Kannada
                                            </option>
                                        </motion.select>
                                    </div>
                                    {summary &&
                                        !isLoading &&
                                        summary !== 'Enter text to summarize' &&
                                        !summary.startsWith('Generating') &&
                                        !summary.startsWith('Error') && (
                                            <div className="flex space-x-3">
                                                <motion.button
                                                    whileHover={{
                                                        scale: 1.1,
                                                        boxShadow: '0 10px 20px rgba(0, 0, 0, 0.2)',
                                                    }}
                                                    whileTap={{ scale: 0.9 }}
                                                    onClick={downloadSummary}
                                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl shadow-md text-sm font-medium transition-all duration-400 ${
                                                        themeMode === 'night'
                                                            ? 'bg-green-600 text-gray-100 hover:bg-green-700'
                                                            : 'bg-green-500 text-white hover:bg-green-600'
                                                    }`}
                                                >
                                                    <FiDownload size={16} /> Download
                                                </motion.button>
                                                <motion.button
                                                    whileHover={{
                                                        scale: 1.1,
                                                        boxShadow: '0 10px 20px rgba(0, 0, 0, 0.2)',
                                                    }}
                                                    whileTap={{ scale: 0.9 }}
                                                    onClick={readSummary}
                                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl shadow-md text-sm font-medium transition-all duration-400 ${
                                                        isSpeaking
                                                            ? themeMode === 'night'
                                                                ? 'bg-red-600 text-gray-100 hover:bg-red-700'
                                                                : 'bg-red-500 text-white hover:bg-red-600'
                                                            : themeMode === 'night'
                                                            ? 'bg-blue-600 text-gray-100 hover:bg-blue-700'
                                                            : 'bg-blue-500 text-white hover:bg-blue-600'
                                                    }`}
                                                >
                                                    <FiVolume2 size={16} /> {isSpeaking ? 'Stop' : 'Read'}
                                                </motion.button>
                                                <motion.button
                                                    whileHover={{
                                                        scale: 1.1,
                                                        boxShadow: '0 10px 20px rgba(0, 0, 0, 0.2)',
                                                    }}
                                                    whileTap={{ scale: 0.9 }}
                                                    onClick={copySummary}
                                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl shadow-md text-sm font-medium transition-all duration-400 ${
                                                        themeMode === 'night'
                                                            ? 'bg-purple-600 text-gray-100 hover:bg-purple-700'
                                                            : 'bg-purple-500 text-white hover:bg-purple-600'
                                                    }`}
                                                >
                                                    {copied ? '✅ Copied!' : <><FiCopy size={16} /> Copy</>}
                                                </motion.button>
                                            </div>
                                        )}
                                </div>

                                <motion.div
                                    key={summary}
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.6 }}
                                    style={getSummaryBackgroundStyle()}
                                    className={`p-8 rounded-2xl shadow-xl border min-h-[320px] glass subtle-glow transition-all duration-600 ${
                                        themeMode === 'night' ? 'border-slate-700/50' : 'border-gray-200/50'
                                    }`}
                                >
                                    {isLoading ? (
                                        <motion.div
                                            className="flex flex-col items-center justify-center h-full space-y-4"
                                            animate={{ scale: [1, 1.05, 1] }}
                                            transition={{ duration: 1, repeat: Infinity }}
                                        >
                                            <div className="wave-loader">
                                                <span className="animate-wave-pulse"></span>
                                                <span className="animate-wave-pulse"></span>
                                                <span className="animate-wave-pulse"></span>
                                                <span className="animate-wave-pulse"></span>
                                            </div>
                                            <p
                                                className={`letter-spacing ${
                                                    themeMode === 'night' ? 'text-gray-300' : 'text-gray-600'
                                                }`}
                                            >
                                                Generating summary...
                                            </p>
                                        </motion.div>
                                    ) : (
                                        <motion.div
                                            className={`prose prose-lg max-w-none h-full overflow-y-auto leading-relaxed`}
                                            style={{
                                                position: 'relative',
                                                zIndex: 1,
                                                fontWeight: themeMode === 'night' ? 500 : 400,
                                            }}
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            transition={{ duration: 0.6 }}
                                        >
                                            {methodUsed === 'textrank' && originalLanguage === 'en' ? (
                                                <ul className="list-none space-y-3">
                                                    {summary.split('\n').map(
                                                        (item, index) =>
                                                            item.trim() && (
                                                                <motion.li
                                                                    key={index}
                                                                    className="flex items-start fade-slide"
                                                                    initial={{ x: -20, opacity: 0 }}
                                                                    animate={{ x: 0, opacity: 1 }}
                                                                    transition={{ duration: 0.3, delay: index * 0.1 }}
                                                                >
                                                                    <span
                                                                        className={
                                                                            themeMode === 'night'
                                                                                ? 'text-blue-300 mr-2'
                                                                                : 'text-blue-500 mr-2'
                                                                        }
                                                                    >
                                                                        •
                                                                    </span>
                                                                    <span>{item.replace('-', '').trim()}</span>
                                                                </motion.li>
                                                            )
                                                    )}
                                                </ul>
                                            ) : (
                                                <div className="whitespace-pre-line">
                                                    {summary.split('\n\n').map((paragraph, index) => (
                                                        <motion.p
                                                            key={index}
                                                            className="mb-4 last:mb-0 fade-slide"
                                                            initial={{ y: 10, opacity: 0 }}
                                                            animate={{ y: 0, opacity: 1 }}
                                                            transition={{ duration: 0.3, delay: index * 0.1 }}
                                                        >
                                                            {paragraph}
                                                        </motion.p>
                                                    ))}
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
                                </motion.div>
                            </motion.div>
                        </div>
                    </motion.div>
                </section>

                <motion.footer
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.8, delay: 0.6 }}
                    className={`py-8 text-center glass subtle-glow ${
                        themeMode === 'night'
                            ? 'bg-gradient-to-r from-slate-900 to-blue-950 text-gray-100'
                            : 'bg-gradient-to-r from-blue-900 to-gray-900 text-gray-700'
                    }`}
                >
                    <p className="text-lg letter-spacing">© 2025 NexSummary. All rights reserved.</p>
                </motion.footer>
            </div>
        </>
    );
}

export default App;