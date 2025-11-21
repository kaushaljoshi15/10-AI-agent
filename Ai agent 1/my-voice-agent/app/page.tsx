'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Volume2, Sparkles, MessageSquare, X, Cpu, Globe, AlertCircle } from 'lucide-react';

export default function VoiceAgentApp() {
  const [showChat, setShowChat] = useState(false);
  const [status, setStatus] = useState('idle'); 
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: string, text: string}[]>([]);
  const [isPreview, setIsPreview] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Check for Preview Environment
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.protocol === 'blob:') {
      setIsPreview(true);
    }
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, showChat]);

  // --- 1. RECORDING ---
  const startRecording = async () => {
    if (isPreview) {
      alert("Preview Mode Detected: You must run 'npm run dev' in your local terminal to use the microphone and backend APIs.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = handleRecordingStop;
      mediaRecorderRef.current.start();
      setStatus('recording');
    } catch (err) {
      alert("Microphone access denied. Please enable microphone permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && status === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  // --- 2. THE "BRAIN" (Connects all 3 APIs) ---
  const handleRecordingStop = async () => {
    setStatus('processing');
    
    // Create the Audio File
    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
    const formData = new FormData();
    formData.append('file', audioBlob);

    try {
      // --------------------------------------------
      // STEP A: AssemblyAI (Speech-to-Text)
      // --------------------------------------------
      console.log("1. Sending audio to AssemblyAI...");
      const sttRes = await fetch('/api/stt', { method: 'POST', body: formData });
      
      if (sttRes.status === 404) throw new Error("Backend Route '/api/stt' not found. Make sure you created the file app/api/stt/route.ts");
      if (!sttRes.ok) throw new Error(await sttRes.text());
      
      const sttData = await sttRes.json();
      const userText = sttData.text;
      
      if (!userText) throw new Error("No speech detected.");
      
      setTranscript(userText);
      addToHistory('user', userText);

      // --------------------------------------------
      // STEP B: Gemini (The Brain)
      // --------------------------------------------
      console.log("2. Sending text to Gemini...");
      const chatRes = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText })
      });

      if (chatRes.status === 404) throw new Error("Backend Route '/api/chat' not found. Make sure you created the file app/api/chat/route.ts");
      if (!chatRes.ok) throw new Error(await chatRes.text());

      const chatData = await chatRes.json();
      const aiText = chatData.reply;
      
      setResponse(aiText);
      addToHistory('agent', aiText);

      // --------------------------------------------
      // STEP C: Murf Falcon (Text-to-Speech)
      // --------------------------------------------
      console.log("3. Generating voice with Murf...");
      const ttsRes = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: aiText })
      });

      if (ttsRes.status === 404) throw new Error("Backend Route '/api/tts' not found. Make sure you created the file app/api/tts/route.ts");
      if (!ttsRes.ok) throw new Error(await ttsRes.text());

      // Handle Binary Stream
      const audioStreamBlob = await ttsRes.blob();
      const audioUrl = URL.createObjectURL(audioStreamBlob);

      // --------------------------------------------
      // STEP D: Playback
      // --------------------------------------------
      if (audioUrl) {
        setStatus('speaking');
        if (audioPlayerRef.current) {
            audioPlayerRef.current.src = audioUrl;
            audioPlayerRef.current.play();
            audioPlayerRef.current.onended = () => {
                setStatus('idle');
                URL.revokeObjectURL(audioUrl);
            };
        }
      }

    } catch (error: any) {
      console.error("Agent Error:", error);
      setStatus('idle');
      const msg = error.message || "Unknown error";
      alert(`Error: ${msg}`);
    }
  };

  const addToHistory = (role: string, text: string) => {
    setChatHistory(prev => [...prev, { role, text }]);
  };

  // --- VISUALS ---
  const getOrbStyle = () => {
    switch(status) {
      case 'recording': return 'from-rose-500 via-red-500 to-orange-500 shadow-rose-500/50 animate-pulse-fast';
      case 'processing': return 'from-amber-300 via-yellow-400 to-orange-400 shadow-amber-400/50 animate-spin-slow';
      case 'speaking': return 'from-cyan-400 via-blue-500 to-purple-600 shadow-blue-500/50 animate-pulse-slow';
      default: return 'from-slate-400 via-slate-500 to-slate-600 shadow-slate-500/20 opacity-80';
    }
  };

  return (
    <div className="relative min-h-screen bg-black overflow-hidden font-sans text-white selection:bg-cyan-500/30">
      
      {/* Preview Mode Warning */}
      {isPreview && (
        <div className="absolute top-0 left-0 w-full z-50 bg-amber-500/10 border-b border-amber-500/20 backdrop-blur-sm text-amber-200 px-4 py-3 text-center text-sm font-medium flex items-center justify-center gap-2">
           <AlertCircle size={16} />
           <span>Preview Mode Detected: Backend APIs unavailable. Run <code>npm run dev</code> locally to test voice features.</span>
        </div>
      )}

      {/* Background Effects */}
      <div className="absolute top-[-20%] left-[-20%] w-[50%] h-[50%] bg-purple-900/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-20%] w-[50%] h-[50%] bg-blue-900/20 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <nav className="relative z-20 flex items-center justify-between px-6 py-6 max-w-7xl mx-auto pt-14 md:pt-6">
        <div className="flex items-center gap-2 tracking-widest text-sm font-semibold uppercase text-slate-400">
          <Sparkles size={16} className="text-cyan-400" />
          <span>Nova<span className="text-white">Agent</span></span>
        </div>
        <button onClick={() => setShowChat(!showChat)} className={`p-2 rounded-full transition-all ${showChat ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-white'}`}>
            <MessageSquare size={20} />
        </button>
      </nav>

      {/* Main Orb Interface */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-[80vh] w-full px-4">
        <div className="relative group">
            <div className={`absolute inset-0 rounded-full blur-2xl transition-all duration-700 opacity-40 group-hover:opacity-60 bg-gradient-to-tr ${getOrbStyle()}`} />
            <div className={`relative w-48 h-48 md:w-64 md:h-64 rounded-full bg-gradient-to-br transition-all duration-700 shadow-2xl flex items-center justify-center ${getOrbStyle()}`}>
                <div className="w-[90%] h-[90%] rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center border border-white/10">
                    {status === 'idle' && <Mic size={40} className="text-white/50" />}
                    {status === 'recording' && <div className="w-20 h-20 bg-white rounded-full animate-ping opacity-20" />}
                    {status === 'processing' && <Cpu size={40} className="text-white animate-pulse" />}
                    {status === 'speaking' && <Volume2 size={40} className="text-white animate-bounce" />}
                </div>
            </div>
        </div>

        <div className="mt-12 text-center space-y-2 h-20">
            <h2 className="text-3xl font-light tracking-tight text-white transition-all duration-300">
                {status === 'idle' && "Tap to Speak"}
                {status === 'recording' && "Listening..."}
                {status === 'processing' && "Thinking..."}
                {status === 'speaking' && "Speaking..."}
            </h2>
            <p className="text-slate-500 text-sm max-w-md mx-auto truncate px-4">
                {status === 'speaking' ? response : status === 'processing' ? transcript : "Ready for conversation."}
            </p>
        </div>

        <div className="fixed bottom-10 z-30">
            <button
                onClick={status === 'recording' ? stopRecording : startRecording}
                disabled={status === 'processing' || status === 'speaking'}
                className={`group relative flex items-center justify-center w-20 h-20 rounded-full transition-all duration-300 hover:scale-110 active:scale-95 shadow-xl ${status === 'recording' ? 'bg-rose-500 text-white shadow-rose-500/40' : 'bg-white text-black shadow-white/20'} disabled:opacity-50 disabled:cursor-not-allowed`}
            >
                {status === 'recording' ? <Square fill="currentColor" size={24} /> : <Mic size={32} className="group-hover:text-cyan-600 transition-colors" />}
            </button>
        </div>
      </main>

      {/* Chat History Drawer */}
      <div className={`fixed top-0 right-0 h-full w-full md:w-[400px] bg-black/80 backdrop-blur-xl border-l border-white/10 shadow-2xl z-40 transform transition-transform duration-500 ease-in-out ${showChat ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="flex flex-col h-full">
            <div className="p-6 border-b border-white/10 flex justify-between items-center">
                <h3 className="font-semibold text-lg flex items-center gap-2"><MessageSquare size={18} className="text-cyan-400"/> History</h3>
                <button onClick={() => setShowChat(false)} className="text-slate-500 hover:text-white"><X size={20}/></button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {chatHistory.length === 0 ? (
                    <div className="text-center text-slate-600 mt-20"><Globe className="mx-auto mb-2 opacity-20" size={48} /><p>No conversation yet.</p></div>
                ) : (
                    chatHistory.map((msg, i) => (
                        <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed border ${msg.role === 'user' ? 'bg-white/10 border-white/5 text-white' : 'bg-cyan-900/20 border-cyan-500/20 text-cyan-100'}`}>
                                {msg.text}
                            </div>
                        </div>
                    ))
                )}
                <div ref={chatEndRef} />
            </div>
          </div>
      </div>

      <audio ref={audioPlayerRef} className="hidden" />
      <style>{`
        @keyframes spin-slow { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes pulse-fast { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .8; transform: scale(1.05); } }
        @keyframes pulse-slow { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .6; transform: scale(1.1); } }
        .animate-spin-slow { animation: spin-slow 3s linear infinite; }
        .animate-pulse-fast { animation: pulse-fast 1.5s ease-in-out infinite; }
        .animate-pulse-slow { animation: pulse-slow 3s ease-in-out infinite; }
      `}</style>
    </div>
  );
}