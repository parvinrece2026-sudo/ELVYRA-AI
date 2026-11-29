
import "./Assistant.css";
import { useState, useRef, useEffect } from "react";
import {
  Brain, Send, Volume2, Mic, Languages, Sparkles,
  User, Bot, ShieldCheck, Trash2, AudioLines, MicOff,
  Square, AlertTriangle
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "";

const languages = {
  English: "en-US",
  Tamil: "ta-IN",
  Malayalam: "ml-IN",
  Hindi: "hi-IN"
};

const welcomeMessages = {
  English: "Hello! Welcome to ELVYRA AI. Ask me any general health-related question. I can help explain symptoms, health readings and medical information.",
  Tamil: "வணக்கம்! ELVYRA AI-க்கு வரவேற்கிறேன். உடல்நலம் தொடர்பான கேள்விகளைக் கேட்கலாம். எளிமையாக விளக்குகிறேன்.",
  Malayalam: "നമസ്കാരം! ELVYRA AI-ലേക്ക് സ്വാഗതം. ആരോഗ്യവുമായി ബന്ധപ്പെട്ട ചോദ്യങ്ങൾ ചോദിക്കാം. ലളിതമായി വിശദീകരിക്കാം.",
  Hindi: "नमस्ते! ELVYRA AI में आपका स्वागत है। आप स्वास्थ्य से जुड़े प्रश्न पूछ सकते हैं।"
};

const emergencyNotices = {
  English: {
    title: "Potential emergency warning",
    message: "If this describes symptoms happening now, contact emergency services immediately. In India, call 112. Do not wait for an AI response."
  },
  Tamil: {
    title: "அவசரநிலை எச்சரிக்கை",
    message: "இந்த அறிகுறிகள் இப்போது ஏற்பட்டிருந்தால், உடனடியாக அவசர உதவியை நாடுங்கள். இந்தியாவில் 112 என்ற எண்ணை அழைக்கவும். AI பதிலுக்காகக் காத்திருக்க வேண்டாம்."
  },
  Malayalam: {
    title: "അടിയന്തര മുന്നറിയിപ്പ്",
    message: "ഈ ലക്ഷണങ്ങൾ ഇപ്പോൾ അനുഭവപ്പെടുകയാണെങ്കിൽ ഉടൻ അടിയന്തര സഹായം തേടുക. ഇന്ത്യയിൽ 112 വിളിക്കുക. AI മറുപടിക്കായി കാത്തിരിക്കരുത്."
  },
  Hindi: {
    title: "आपातकालीन चेतावनी",
    message: "यदि ये लक्षण अभी हो रहे हैं, तो तुरंत आपातकालीन सहायता लें। भारत में 112 पर कॉल करें। AI के जवाब का इंतज़ार न करें।"
  }
};

function Assistant({ initialHealthRequest }) {
  const [language, setLanguage] = useState("English");
  const [question, setQuestion] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speakingMessageIndex, setSpeakingMessageIndex] = useState(null);
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState([
    {
      type: "bot",
      text: welcomeMessages.English,
      language: "English"
    }
  ]);

  const conversationEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);
  const speechAbortRef = useRef(null);
  const speechRequestRef = useRef(0);
  const messagesRef = useRef(messages);
  const sendMessageRef = useRef(null);
  const lastAutoRequestRef = useRef("");

  useEffect(() => {
    messagesRef.current = messages;
    conversationEndRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      speechAbortRef.current?.abort();
      audioRef.current?.pause();

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  // Stop current speech and cancel any pending voice request.
  const stopSpeaking = () => {
    speechRequestRef.current += 1;

    speechAbortRef.current?.abort();
    speechAbortRef.current = null;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    setSpeaking(false);
    setSpeakingMessageIndex(null);
  };

  const detectScriptLanguage = (text) => {
    if (/[\u0B80-\u0BFF]/.test(text)) return "Tamil";
    if (/[\u0D00-\u0D7F]/.test(text)) return "Malayalam";
    if (/[\u0900-\u097F]/.test(text)) return "Hindi";
    return language;
  };

  const sendMessage = async (providedText) => {
    const userMessage = (providedText || question).trim();

    if (!userMessage || loading) return;

    const detectedLanguage = detectScriptLanguage(userMessage);

    const updatedMessages = [
      ...messagesRef.current,
      {
        type: "user",
        text: userMessage
      }
    ];

    messagesRef.current = updatedMessages;
    setMessages(updatedMessages);
    setQuestion("");
    setLoading(true);
    stopSpeaking();

    try {
      const chatHistory = updatedMessages.map((message) => ({
        role: message.type === "user" ? "user" : "assistant",
        content: message.text
      }));

      const response = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: chatHistory,
          language: detectedLanguage
        })
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error(
          response.ok
            ? "ELVYRA AI returned an unreadable response. Please try again."
            : "ELVYRA AI is temporarily unavailable. Please try again."
        );
      }

      if (!response.ok) {
        throw new Error(data.error || "Unable to get an AI response.");
      }

      const botMessage = {
        type: "bot",
        text: data.answer,
        language: data.language || detectedLanguage,
        emergency: data.emergency === true
      };

      messagesRef.current = [...messagesRef.current, botMessage];
      setMessages([...messagesRef.current]);

    } catch (error) {
      const errorMessage = {
        type: "bot",
        text: error instanceof TypeError ? "Sorry, ELVYRA AI could not connect. Please try again shortly." : (error.message || "Something went wrong. Please try again."),
        language: "English"
      };

      messagesRef.current = [...messagesRef.current, errorMessage];
      setMessages([...messagesRef.current]);

    } finally {
      setLoading(false);
    }
  };

  sendMessageRef.current = sendMessage;

  useEffect(() => {
    if (!initialHealthRequest) return;

    const requestKey = JSON.stringify(initialHealthRequest);

    if (lastAutoRequestRef.current === requestKey) return;

    lastAutoRequestRef.current = requestKey;

    let healthPrompt = "";

    if (initialHealthRequest.type === "body-symptom") {
      const { area, symptom, severity, notes, request } = initialHealthRequest;

      if (!area || !symptom) return;

      healthPrompt = `
I entered these details in ELVYRA AI Body Health Map.

Body area: ${area}
Symptom: ${symptom}
Severity: ${severity || "Not specified"}
Additional details: ${notes || "Not provided"}

${request || "Explain the symptom and possible general causes without diagnosing."}

Use simple language.
Consider that the user may be a teenager.
Do not diagnose or prescribe medicines.
Do not claim food can cure symptoms.
Include warning signs and when to seek medical care.
`;
    }

    if (initialHealthRequest.type === "blood-pressure") {
      const { systolic, diastolic, pulse, date, notes } = initialHealthRequest;

      healthPrompt = `
I entered a blood pressure reading in ELVYRA AI.

Systolic: ${systolic} mmHg
Diastolic: ${diastolic} mmHg
Pulse: ${pulse} bpm
Date: ${date}
Additional details: ${notes || "Not provided"}

Explain these measurements in simple language.
Do not diagnose or classify using adult blood pressure ranges.
Blood pressure in teenagers requires age-appropriate professional interpretation.
Explain general precautions and when to seek medical help.
Do not prescribe medicines.
`;
    }

    if (healthPrompt) {
      sendMessageRef.current?.(healthPrompt);
    }
  }, [initialHealthRequest]);

  // Play an AI message and allow it to be stopped at any time.
  const speakMessage = async (text, messageLanguage = language, messageIndex = null) => {
    stopSpeaking();

    const requestId = ++speechRequestRef.current;
    const controller = new AbortController();

    speechAbortRef.current = controller;

    try {
      setSpeaking(true);
      setSpeakingMessageIndex(messageIndex);

      const response = await fetch(`${API}/api/speak`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        signal: controller.signal,
        body: JSON.stringify({
          text,
          language: messageLanguage
        })
      });

      if (!response.ok) {
        let errorMessage = "Voice service is temporarily unavailable. Please try again.";

        try {
          const errorData = await response.json();

          if (typeof errorData?.error === "string" && errorData.error.trim()) {
            errorMessage = errorData.error;
          }
        } catch {
          // Use the friendly fallback message.
        }

        throw new Error(errorMessage);

      }

      const audioBlob = await response.blob();

      // Do not play audio if the user has already pressed Stop.
      if (requestId !== speechRequestRef.current) return;

      const audioUrl = URL.createObjectURL(audioBlob);
      audioUrlRef.current = audioUrl;

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      const finishAudio = () => {
        if (audioRef.current !== audio) return;

        audioRef.current = null;

        if (audioUrlRef.current === audioUrl) {
          URL.revokeObjectURL(audioUrl);
          audioUrlRef.current = null;
        }

        setSpeaking(false);
        setSpeakingMessageIndex(null);
      };

      audio.onended = finishAudio;
      audio.onerror = finishAudio;

      await audio.play();

    } catch (error) {
      if (error.name === "AbortError") return;

      if (requestId === speechRequestRef.current) {
        setSpeaking(false);
        setSpeakingMessageIndex(null);
        alert(error.message);
      }

    } finally {
      if (requestId === speechRequestRef.current) {
        speechAbortRef.current = null;
      }
    }
  };

  const stopVoiceInput = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const startVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert(
        "Speech recognition is not supported in this browser. Please use an updated version of Google Chrome."
      );
      return;
    }

    if (listening) {
      stopVoiceInput();
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = languages[language];
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognitionRef.current = recognition;

    recognition.onstart = () => {
      setListening(true);
      console.log("ELVYRA microphone started:", recognition.lang);
    };

    recognition.onresult = (event) => {
      let transcript = "";

      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }

      if (transcript.trim()) {
        setQuestion(transcript.trim());
        console.log("Recognized speech:", transcript);
      }
    };

    recognition.onerror = (event) => {
      console.error("ELVYRA microphone error:", event.error);
      setListening(false);

      const errors = {
        "not-allowed": "Microphone permission was denied. Check Chrome permissions.",
        "audio-capture": "No working microphone was detected. Check your Windows microphone.",
        "no-speech": "No speech was detected. Please try speaking again.",
        "network": "Speech recognition network service failed. Check your internet connection.",
        "service-not-allowed": "The browser speech recognition service is unavailable.",
        "language-not-supported": "This language is not supported by the browser speech service."
      };

      alert(
        errors[event.error] || `Microphone error: ${event.error}`
      );
    };

    recognition.onnomatch = () => {
      alert("Speech was not recognized. Please speak clearly and try again.");
    };

    recognition.onend = () => {
      setListening(false);
      console.log("ELVYRA microphone stopped.");
    };

    try {
      recognition.start();
    } catch (error) {
      setListening(false);
      console.error("Microphone start error:", error);
      alert("Microphone could not start. Please try again.");
    }
  };

  const clearConversation = () => {
    stopSpeaking();
    recognitionRef.current?.abort();

    setListening(false);
    setQuestion("");
    setLoading(false);

    const welcome = {
      type: "bot",
      text: welcomeMessages[language],
      language
    };

    messagesRef.current = [welcome];
    setMessages([welcome]);
  };

  return (
    <div className="page-content assistant-page">

      <header className="assistant-header">
        <div className="assistant-title-box">
          <span className="assistant-eyebrow">ELVYRA AI HEALTHCARE</span>
          <h1>AI Health Assistant</h1>
          <p>Your intelligent multilingual health information assistant.</p>
        </div>

        <div className="assistant-header-icon">
          <Brain size={27} />
        </div>
      </header>

      <section className="assistant-language-card">
        <div className="assistant-language-info">
          <div className="assistant-icon">
            <Languages size={22} />
          </div>
          <div>
            <h2>Language Preferences</h2>
            <p>Choose your preferred voice input language</p>
          </div>
        </div>

        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="assistant-language-select"
        >
          {Object.keys(languages).map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </section>

      <section className="assistant-voice-card">
        <div className="assistant-voice-info">
          <div className="assistant-voice-icon">
            <AudioLines size={22} />
          </div>
          <div>
            <h2>Voice Assistant</h2>
            <p>
              {listening ? "Listening for your question..." :
               speaking ? "Assistant is speaking..." :
               loading ? "Generating AI response..." :
               "Voice interaction status"}
            </p>
          </div>
        </div>

        <div className={`assistant-waveform ${listening || speaking ? "active" : ""}`}>
          {Array.from({ length: 25 }).map((_, index) => (
            <span key={index} style={{ "--bar-index": index }} />
          ))}
        </div>

        <div className="assistant-voice-status">
          <span className={`assistant-status-indicator ${listening || speaking || loading ? "working" : ""}`} />
          {listening ? "Listening" : speaking ? "Speaking" : loading ? "Thinking" : "Ready"}
        </div>
      </section>

      <section className="assistant-chat-card">

        <div className="assistant-chat-header">
          <div className="assistant-chat-profile">
            <div className="assistant-bot-avatar">
              <Brain size={22} />
            </div>
            <div>
              <h2>ELVYRA Assistant</h2>
              <p><span className="assistant-status-dot" /> AI Health Information</p>
            </div>
          </div>

          <button
            className="assistant-clear-button"
            onClick={clearConversation}
            type="button"
            title="Clear conversation"
          >
            <Trash2 size={16} />
            <span>Clear</span>
          </button>
        </div>

        <div className="assistant-conversation">
          {messages.map((message, index) => (
            <div key={index} className={`assistant-message-row ${message.type}`}>
              <div className="assistant-message-avatar">
                {message.type === "bot" ? <Bot size={19} /> : <User size={19} />}
              </div>

              <div className="assistant-message-content">
                <span className="assistant-message-name">
                  {message.type === "bot" ? "ELVYRA Assistant" : "You"}
                </span>

                {message.emergency && (
                  <div className="assistant-emergency-notice" role="alert">
                    <div className="assistant-emergency-heading">
                      <AlertTriangle size={19} />
                      <strong>
                        {emergencyNotices[message.language]?.title ||
                          emergencyNotices.English.title}
                      </strong>
                    </div>
                    <p>
                      {emergencyNotices[message.language]?.message ||
                        emergencyNotices.English.message}
                    </p>
                  </div>
                )}

                <div className={`assistant-message-bubble ${message.emergency ? "emergency-message" : ""}`}>
                  <p>{message.text}</p>

                  {message.type === "bot" && (
                    <div className="assistant-speech-controls">
                      <button
                        className="assistant-listen-button"
                        onClick={() => speakMessage(
                          message.text,
                          message.language || language,
                          index
                        )}
                        type="button"
                        disabled={speaking}
                      >
                        <Volume2 size={16} />
                        Listen
                      </button>

                      {speaking && speakingMessageIndex === index && (
                        <button
                          className="assistant-listen-button assistant-stop-button"
                          onClick={stopSpeaking}
                          type="button"
                        >
                          <Square size={15} />
                          Stop
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="assistant-message-row bot">
              <div className="assistant-message-avatar"><Bot size={19} /></div>
              <div className="assistant-message-content">
                <span className="assistant-message-name">ELVYRA Assistant</span>
                <div className="assistant-message-bubble">
                  <p>ELVYRA AI is analyzing your question...</p>
                </div>
              </div>
            </div>
          )}

          <div ref={conversationEndRef} />
        </div>

        <div className="assistant-input-area">
          {listening && (
            <div className="assistant-listening-message">
              <span className="assistant-status-indicator working" />
              Listening... Speak your question clearly.
            </div>
          )}

          <div className="assistant-input-wrapper">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") sendMessage();
              }}
              placeholder="Ask ELVYRA AI about your health..."
              disabled={loading}
            />

            <button
              className={`assistant-mic-button ${listening ? "recording" : ""}`}
              onClick={startVoiceInput}
              type="button"
              disabled={loading}
            >
              {listening ? <MicOff size={19} /> : <Mic size={19} />}
            </button>

            <button
              className="assistant-send-button"
              onClick={() => sendMessage()}
              type="button"
              disabled={!question.trim() || loading}
            >
              <Send size={17} />
              Send
            </button>
          </div>

          <p className="assistant-input-hint">
            <Sparkles size={13} />
            Ask about symptoms, BP readings, reports and general health.
          </p>
        </div>
      </section>

      <div className="assistant-disclaimer">
        <ShieldCheck size={18} />
        <p>
          ELVYRA AI provides general educational health information.
          It does not diagnose conditions or replace professional medical advice.
        </p>
      </div>
    </div>
  );
}

export default Assistant;
