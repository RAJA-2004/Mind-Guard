"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { AlertCircle, Loader2, PhoneCall, Sparkles, ShieldCheck } from "lucide-react";
import { apiUrl } from "@/lib/config";
import { speakWithBestVoice, cancelSpeech, prewarmVoice } from "@/lib/voice/speak";
import { ImmersiveVoiceCall, type VoiceCallStatus } from "@/components/patient/immersive-voice-call";

interface QuestionnaireResponse {
  question: string;
  answer: string;
}

interface AnalysisState {
  status: "idle" | "analyzing" | "complete" | "error";
  message: string;
}

const questions = [
  "How would you describe your mood today? Please explain how you're feeling.",
  "Could you describe your anxiety levels today? Are you feeling calm, slightly worried, or very anxious?",
  "Tell me about your stress levels. How are you coping with daily pressures?",
  "How did you sleep last night? Please describe the quality and duration of your sleep.",
  "How are your energy levels today? Do you feel energetic, tired, or somewhere in between?",
  "How would you describe your appetite today? Have there been any changes in your eating patterns?",
  "How is your ability to focus and concentrate today? Are you finding it easy or difficult to stay on task?",
  "Tell me about your social interactions today. Have you been connecting with others?",
  "What physical activities have you done today? How active have you been?",
  "How would you describe your motivation levels today? What's driving you or holding you back?",
  "Are you experiencing any physical symptoms? Please describe them in detail.",
  "Have you been taking your prescribed medications? Please tell me about your medication routine.",
  "Have you used any substances in the last 24 hours? If comfortable, please provide details.",
  "Have you had any thoughts of self-harm? Please be honest and know that help is available.",
  "What specific things are causing you distress today? Please describe any concerns or worries.",
];

interface VoiceQuestionnaireProps {
  /**
   * Called after the backend has returned insights.  The freshly
   * analysed health data is forwarded so the parent can update its
   * state immediately — without this, the Insights tab would keep
   * showing stale data from the last `GET /api/health-tracking/:id`
   * until the page is refreshed.
   */
  onComplete?: (result?: any) => void;
}

const AVATAR_URL =
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop&crop=face";

export function VoiceQuestionnaire({ onComplete }: VoiceQuestionnaireProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(-1);
  const [responses, setResponses] = useState<QuestionnaireResponse[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string>("");
  const [isComplete, setIsComplete] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const recognitionRef = useRef<any>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mutedRef = useRef(false);
  const endedRef = useRef(false);
  const [analysisState, setAnalysisState] = useState<AnalysisState>({
    status: "idle",
    message: "",
  });

  useEffect(() => {
    prewarmVoice();
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      cancelSpeech();
    };
  }, []);

  useEffect(() => {
    const storedUserId = localStorage.getItem("mindguard_user_id");
    if (!storedUserId) {
      const newUserId = crypto.randomUUID();
      localStorage.setItem("mindguard_user_id", newUserId);
    }
  }, []);

  const speakMessage = async (text: string): Promise<void> => {
    setIsSpeaking(true);
    try {
      await speakWithBestVoice(text);
    } catch (err) {
      console.error("speakWithBestVoice failed:", err);
    } finally {
      setIsSpeaking(false);
    }
  };

  const startListening = () => {
    // Honour mute — when muted we still keep the call open but
    // never open the mic.
    if (mutedRef.current || endedRef.current) return;

    try {
      const SpeechRecognitionCtor =
        (window as any).webkitSpeechRecognition ||
        (window as any).SpeechRecognition;
      if (!SpeechRecognitionCtor) {
        setError("Speech recognition is not supported in this browser");
        return;
      }
      recognitionRef.current = new SpeechRecognitionCtor();
      const recognition = recognitionRef.current;

      recognition.lang = "en-US";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        setError("");
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        handleResponse(transcript);
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        setError("Failed to recognize speech. Please try again.");
        setIsListening(false);
        timeoutRef.current = setTimeout(() => {
          if (!isComplete && !endedRef.current && currentQuestionIndex >= 0) {
            startListening();
          }
        }, 1000);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (error) {
      console.error("Speech recognition error:", error);
      setError("Speech recognition is not supported in this browser");
      setIsListening(false);
    }
  };

  const handleResponse = (response: string) => {
    if (currentQuestionIndex >= 0 && currentQuestionIndex < questions.length) {
      const newResponses = [...responses];
      newResponses[currentQuestionIndex] = {
        question: questions[currentQuestionIndex],
        answer: response,
      };
      setResponses(newResponses);

      timeoutRef.current = setTimeout(() => {
        if (currentQuestionIndex < questions.length - 1) {
          setCurrentQuestionIndex((prev) => prev + 1);
        } else {
          handleCompletion(newResponses);
        }
      }, 1500);
    }
  };

  const handleCompletion = async (finalResponses: QuestionnaireResponse[]) => {
    try {
      setIsComplete(true);
      setIsListening(false);
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }

      setAnalysisState({
        status: "analyzing",
        message: "AI engine is analyzing your responses...",
      });

      const userId = localStorage.getItem("mindguard_user_id");
      const token = document.cookie
        .split("; ")
        .find((row) => row.startsWith("token="))
        ?.split("=")[1];

      if (!userId || !token) {
        throw new Error("Authentication required");
      }

      const formattedData = formatResponsesForBackend(finalResponses);
      const requestBody = {
        ...formattedData,
        user_id: userId,
        assessmentType: "voice",
        raw_responses: finalResponses.map((r) => ({
          question: r.question,
          answer: r.answer,
        })),
      };

      setAnalysisState({
        status: "analyzing",
        message: "Processing responses and generating insights...",
      });

      const response = await fetch(`${apiUrl}/api/health-tracking`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-auth-token": token,
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log("Voice assessment response data:", data);

      setAnalysisState({
        status: "complete",
        message: "Analysis complete! Switching to insights...",
      });

      await speakMessage(
        "Thank you for completing the assessment. Your responses have been analyzed. I'll now show you your insights.",
      );

      setTimeout(() => {
        if (onComplete) {
          // Forward the fresh POST payload so the parent can update
          // its `healthData` before switching tabs.
          onComplete(data);
        }
      }, 1500);
    } catch (error) {
      console.error("Error saving responses:", error);
      setAnalysisState({
        status: "error",
        message: "Failed to analyze responses. Please try again.",
      });
    }
  };

  const formatResponsesForBackend = (responses: QuestionnaireResponse[]) => {
    const getSentimentScore = (response: string): number => {
      const text = response.toLowerCase();
      if (text.includes("great") || text.includes("excellent") || text.includes("very good")) return 9;
      if (text.includes("good") || text.includes("well") || text.includes("positive")) return 8;
      if (text.includes("okay") || text.includes("fine") || text.includes("alright")) return 6;
      if (text.includes("terrible") || text.includes("awful") || text.includes("very bad")) return 2;
      if (text.includes("bad") || text.includes("poor") || text.includes("not good")) return 3;
      if (text.includes("struggling") || text.includes("difficult")) return 4;
      return 5;
    };

    const getAnxietyLevel = (response: string): string => {
      const text = response.toLowerCase();
      if (text.includes("very anxious") || text.includes("extremely") || text.includes("severe")) return "severe";
      if (text.includes("quite") || text.includes("moderate") || text.includes("somewhat")) return "moderate";
      if (text.includes("slightly") || text.includes("mild") || text.includes("a little")) return "mild";
      if (text.includes("calm") || text.includes("relaxed") || text.includes("no anxiety")) return "none";
      return "mild";
    };

    const getPhysicalSymptomLevel = (response: string): string => {
      const text = response.toLowerCase();
      if (text.includes("no ") || text.includes("none")) return "none";
      if (text.includes("severe") || text.includes("intense") || text.includes("extreme")) return "severe";
      if (text.includes("moderate") || text.includes("significant")) return "moderate";
      return "mild";
    };

    return {
      mood: getSentimentScore(responses[0].answer),
      anxiety: getAnxietyLevel(responses[1].answer),
      sleep_quality: getSentimentScore(responses[3].answer),
      energy_levels: getSentimentScore(responses[4].answer),
      physical_symptoms: getPhysicalSymptomLevel(responses[10].answer),
      concentration: getSentimentScore(responses[6].answer),
      self_care: responses[8].answer.toLowerCase().includes("no")
        ? "none"
        : responses[8].answer.toLowerCase().includes("little")
        ? "minimal"
        : responses[8].answer.toLowerCase().includes("lot")
        ? "extensive"
        : "moderate",
      social_interactions: getSentimentScore(responses[7].answer),
      intrusive_thoughts: getPhysicalSymptomLevel(responses[14].answer),
      optimism: getSentimentScore(responses[9].answer),
      stress_factors: responses[14].answer,
      coping_strategies: responses[2].answer,
      social_support: getSentimentScore(responses[7].answer),
      self_harm: responses[13].answer.toLowerCase().includes("no")
        ? "none"
        : responses[13].answer.toLowerCase().includes("thought")
        ? "passive"
        : responses[13].answer.toLowerCase().includes("plan")
        ? "active"
        : "severe",
      discuss_professional: responses[14].answer,
      medication_adherence: responses[11].answer,
      substance_use: responses[12].answer,
      appetite_changes: responses[5].answer,
    };
  };

  const startQuestionnaire = async () => {
    endedRef.current = false;
    mutedRef.current = false;
    setMuted(false);
    setIsStarted(true);
    setCurrentQuestionIndex(0);
    setResponses([]);
    setIsComplete(false);
    setError("");

    await speakMessage(
      "I will now ask you several questions about your mental health and well-being. " +
        "Please take your time to answer each question thoroughly and honestly. " +
        "You can speak naturally and provide as much detail as you feel comfortable sharing. " +
        "I'll listen carefully to your responses.",
    );

    await askCurrentQuestion();
  };

  const askCurrentQuestion = async () => {
    if (currentQuestionIndex >= 0 && currentQuestionIndex < questions.length) {
      try {
        await speakMessage(questions[currentQuestionIndex]);
        timeoutRef.current = setTimeout(() => {
          startListening();
        }, 500);
      } catch (error) {
        console.error("Error speaking question:", error);
        setError("Failed to speak question. Please try again.");
      }
    }
  };

  useEffect(() => {
    if (currentQuestionIndex >= 0 && !isComplete) {
      askCurrentQuestion();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestionIndex]);

  // ---------- Mute / End handlers ---------- //
  const handleToggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next) {
      // Stop any active listening session.
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListening(false);
    } else if (
      isStarted &&
      !isComplete &&
      currentQuestionIndex >= 0 &&
      !isSpeaking
    ) {
      startListening();
    }
  };

  const handleEndCall = () => {
    endedRef.current = true;
    cancelSpeech();
    try {
      recognitionRef.current?.stop();
    } catch {}
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsStarted(false);
    setCurrentQuestionIndex(-1);
    setIsListening(false);
    setIsSpeaking(false);
    setIsComplete(false);
    setAnalysisState({ status: "idle", message: "" });
  };

  // ---------- Derive status for the immersive overlay ---------- //
  const callStatus: VoiceCallStatus =
    analysisState.status === "analyzing" || analysisState.status === "complete"
      ? "analyzing"
      : isSpeaking
      ? "talking"
      : isListening
      ? "listening"
      : currentQuestionIndex < 0
      ? "connecting"
      : "thinking";

  const overlayCaption =
    analysisState.status === "analyzing"
      ? analysisState.message
      : currentQuestionIndex >= 0 && currentQuestionIndex < questions.length
      ? questions[currentQuestionIndex]
      : undefined;

  const overlayProgress =
    currentQuestionIndex >= 0
      ? (currentQuestionIndex + (isComplete ? 1 : 0)) / questions.length
      : 0;

  // ---------- Render ---------- //
  return (
    <div className="space-y-4 p-4">
      {/* Pre-call landing card */}
      {!isStarted && analysisState.status !== "complete" && (
        <Card className="overflow-hidden border-primary/20">
          <div className="hero-gradient relative p-8 md:p-10">
            <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  Immersive Voice Assessment
                </div>
                <h2 className="text-3xl font-bold leading-tight">
                  Have a real conversation with your AI companion
                </h2>
                <p className="text-muted-foreground">
                  Speak naturally — MindGuard will listen, ask follow-up
                  questions, and analyse your wellbeing in real time, just
                  like a video call with a friendly therapist.
                </p>

                <div className="flex flex-wrap gap-3 pt-1">
                  <div className="flex items-center gap-2 rounded-full bg-background/70 px-3 py-1.5 text-xs">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    Private &amp; encrypted
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-background/70 px-3 py-1.5 text-xs">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    {questions.length} guided questions
                  </div>
                  <div className="flex items-center gap-2 rounded-full bg-background/70 px-3 py-1.5 text-xs">
                    <PhoneCall className="h-3.5 w-3.5 text-primary" />
                    ~5 minute call
                  </div>
                </div>

                <Button
                  onClick={startQuestionnaire}
                  size="lg"
                  className="mt-2 gap-2 rounded-full px-6 shadow-lg button-glow"
                >
                  <PhoneCall className="h-5 w-5" />
                  Start Voice Assessment
                </Button>
              </div>

              {/* Decorative preview of the orb */}
              <div className="relative mx-auto hidden aspect-square w-full max-w-[260px] items-center justify-center md:flex">
                <div
                  className="absolute inset-0 rounded-full opacity-70"
                  style={{
                    background:
                      "conic-gradient(from 0deg, transparent, hsl(var(--primary) / 0.55), transparent 60%)",
                    filter: "blur(28px)",
                    animation: "voice-orb-spin 14s linear infinite",
                  }}
                />
                <div className="relative h-[150px] w-[150px] overflow-hidden rounded-full border-4 border-background shadow-2xl ring-4 ring-primary/20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={AVATAR_URL}
                    alt="MindGuard AI"
                    className="h-full w-full object-cover"
                  />
                </div>
                {/* A few static decorative dots around the preview orb */}
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => (
                  <span
                    key={i}
                    aria-hidden
                    className="absolute h-1.5 w-1.5 rounded-full bg-primary"
                    style={{
                      transform: `rotate(${deg}deg) translateX(110px)`,
                      boxShadow: "0 0 8px hsl(var(--primary))",
                      animation: `voice-particle-twinkle 2.4s ease-in-out infinite ${i * 0.15}s`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Post-call analyzing card */}
      {analysisState.status === "analyzing" && !isStarted && (
        <Card className="p-6">
          <div className="space-y-6 text-center py-8">
            <h3 className="text-xl font-semibold">Analyzing Responses</h3>
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">{analysisState.message}</p>
            </div>
            <Progress value={66} className="w-full" />
          </div>
        </Card>
      )}

      {/* Post-call summary if user finished without auto-redirect */}
      {isComplete && !isStarted && responses.length > 0 && analysisState.status !== "analyzing" && (
        <Card className="p-6">
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">Assessment Complete</h3>
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {responses.map((response, index) => (
                <div key={index} className="border rounded-lg p-3">
                  <p className="font-medium">{response.question}</p>
                  <p className="text-muted-foreground">{response.answer}</p>
                </div>
              ))}
            </div>
            <Button onClick={startQuestionnaire} className="mt-4">
              Start New Assessment
            </Button>
          </div>
        </Card>
      )}

      {error && !isStarted && (
        <div className="flex items-center gap-2 text-sm text-red-500">
          <AlertCircle className="h-4 w-4" />
          <p>{error}</p>
        </div>
      )}

      {/* The immersive call overlay */}
      <ImmersiveVoiceCall
        open={isStarted}
        status={callStatus}
        avatarUrl={AVATAR_URL}
        agentName="MindGuard"
        agentTagline="Mental Health Support Buddy and Companion"
        caption={overlayCaption}
        progress={overlayProgress}
        muted={muted}
        onToggleMute={handleToggleMute}
        onEndCall={handleEndCall}
      />
    </div>
  );
}
