"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Bot,
  Send,
  User,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/config";

interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const initialMessages: Message[] = [
  {
    id: 1,
    role: "assistant",
    content:
      "Hi, I'm so glad you're here. I'm your mindful AI companion — a calm, judgement-free space to talk through whatever's on your mind. What would you like to explore today?",
    timestamp: new Date().toISOString(),
  },
];

const suggestedQuestions = [
  { label: "Improve my sleep quality", icon: "💤" },
  { label: "Suggest self-care activities", icon: "🌿" },
  { label: "Help me recognize burnout", icon: "🔥" },
  { label: "Calm a racing mind", icon: "🧘" },
];

export function AIChat() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [userId, setUserId] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const storedUserId = localStorage.getItem("mindguard_user_id");
    if (storedUserId) {
      setUserId(storedUserId);
    } else {
      const newUserId = crypto.randomUUID();
      localStorage.setItem("mindguard_user_id", newUserId);
      setUserId(newUserId);
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isLoading]);

  // Auto-grow textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }, [newMessage]);

  const startListening = () => {
    try {
      setIsListening(true);
      setError("");

      const SR =
        (window as any).webkitSpeechRecognition ||
        (window as any).SpeechRecognition;
      if (!SR) {
        setError("Voice input isn't supported in this browser.");
        setIsListening(false);
        return;
      }
      const recognition = new SR();
      recognition.lang = "en-US";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setNewMessage(transcript);
        handleSendMessage(transcript);
      };
      recognition.onerror = () => {
        setError("Couldn't catch that — please try again.");
        setIsListening(false);
      };
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setError("Voice input isn't available right now.");
      setIsListening(false);
    }
  };

  const speakMessage = (text: string, id: number) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const englishVoice =
      voices.find((v) => v.lang.includes("en") && v.name.includes("Natural")) ||
      voices.find((v) => v.lang.includes("en")) ||
      voices[0];
    if (englishVoice) utterance.voice = englishVoice;
    utterance.lang = "en-US";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => {
      setIsSpeaking(true);
      setSpeakingId(id);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeakingId(null);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeakingId(null);
    };
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setSpeakingId(null);
    }
  };

  const handleSendMessage = async (voiceMessage?: string) => {
    const messageToSend = voiceMessage || newMessage;
    if (!messageToSend.trim() || isLoading) return;

    const userMessage: Message = {
      id: messages.length + 1,
      role: "user",
      content: messageToSend,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setNewMessage("");
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch(`${apiUrl}/api/health-tracking/ai-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: messageToSend,
          userId,
          conversationHistory: messages.map((msg) => ({
            role: msg.role,
            content: msg.content,
          })),
        }),
      });

      if (!response.ok) throw new Error(`Server error! status: ${response.status}`);

      const data = await response.json();
      const aiMessage: Message = {
        id: messages.length + 2,
        role: "assistant",
        content: data.response,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch {
      setError("Failed to get a response. Please try again.");
      setMessages((prev) => [
        ...prev,
        {
          id: messages.length + 2,
          role: "assistant",
          content:
            "I'm having trouble reaching the server right now. Please try again in a moment.",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSuggestedQuestion = (question: string) => {
    setNewMessage(question);
    textareaRef.current?.focus();
  };

  const resetConversation = () => {
    stopSpeaking();
    setMessages(initialMessages);
    setNewMessage("");
    setError("");
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    const formattedHours = hours % 12 || 12;
    const formattedMinutes = minutes.toString().padStart(2, "0");
    return `${formattedHours}:${formattedMinutes} ${ampm}`;
  };

  const formatMessageContent = (content: string) => {
    const lines = content.split("\n");

    const processItalics = (
      text: string,
      lineIdx: number,
      counter: number
    ): React.ReactNode[] => {
      const result: React.ReactNode[] = [];
      const italicRegex = /(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g;
      let lastIndex = 0;
      let match;
      while ((match = italicRegex.exec(text)) !== null) {
        if (match.index > lastIndex)
          result.push(text.substring(lastIndex, match.index));
        result.push(
          <em
            key={`italic-${lineIdx}-${counter}-${match.index}`}
            className="italic"
          >
            {match[1]}
          </em>
        );
        lastIndex = match.index + match[0].length;
      }
      if (lastIndex < text.length) result.push(text.substring(lastIndex));
      return result.length > 0 ? result : [text];
    };

    const processMarkdown = (text: string, lineIndex: number): React.ReactNode[] => {
      const result: React.ReactNode[] = [];
      const boldRegex = /\*\*(.+?)\*\*/g;
      let lastIndex = 0;
      let match;
      let keyCounter = 0;
      while ((match = boldRegex.exec(text)) !== null) {
        if (match.index > lastIndex) {
          result.push(
            ...processItalics(
              text.substring(lastIndex, match.index),
              lineIndex,
              keyCounter++
            )
          );
        }
        result.push(
          <strong
            key={`bold-${lineIndex}-${keyCounter++}`}
            className="font-semibold text-foreground"
          >
            {match[1]}
          </strong>
        );
        lastIndex = match.index + match[0].length;
      }
      if (lastIndex < text.length) {
        result.push(...processItalics(text.substring(lastIndex), lineIndex, keyCounter++));
      }
      return result;
    };

    return lines.map((line, lineIndex) => {
      const processed = processMarkdown(line, lineIndex);
      return (
        <div key={lineIndex} className={line.trim() === "" ? "h-2" : ""}>
          {processed.length > 0 ? processed : line}
        </div>
      );
    });
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between gap-4 border-b border-border/60 px-5 py-4 md:px-6">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="absolute inset-0 -m-1 rounded-full bg-gradient-to-tr from-primary via-accent to-secondary opacity-70 blur-md" />
            <div className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-lg">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold leading-none">
                Mindful Companion
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-500">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Online
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Compassionate · Confidential · Always listening
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={resetConversation}
          className="gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New chat</span>
        </Button>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto scroll-smooth px-4 py-4 md:px-8 md:py-6"
        style={{ scrollbarWidth: "thin" }}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {messages.map((message) => {
            const isUser = message.role === "user";
            return (
              <div
                key={message.id}
                className={cn(
                  "flex items-end gap-3 fade-up",
                  isUser ? "justify-end" : "justify-start"
                )}
              >
                {!isUser && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-md">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={cn(
                    "group relative max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm transition-all md:max-w-[75%]",
                    isUser
                      ? "rounded-br-md bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-primary/20"
                      : "rounded-bl-md border border-border/60 bg-background/80 text-foreground backdrop-blur"
                  )}
                >
                  <div className="space-y-1">
                    {formatMessageContent(message.content)}
                  </div>
                  <div
                    className={cn(
                      "mt-2 flex items-center gap-2 text-[10px]",
                      isUser
                        ? "justify-end text-primary-foreground/80"
                        : "justify-start text-muted-foreground"
                    )}
                  >
                    <span>{formatTime(message.timestamp)}</span>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() =>
                          speakingId === message.id && isSpeaking
                            ? stopSpeaking()
                            : speakMessage(message.content, message.id)
                        }
                        className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground/70 transition-all hover:bg-muted hover:text-foreground opacity-0 group-hover:opacity-100"
                        aria-label="Read aloud"
                      >
                        {speakingId === message.id && isSpeaking ? (
                          <VolumeX className="h-3 w-3" />
                        ) : (
                          <Volume2 className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {isUser && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground shadow-sm">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-end gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-md">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl rounded-bl-md border border-border/60 bg-background/80 px-4 py-3 backdrop-blur">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0.3s]" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-border/60 bg-background/40 px-4 py-4 backdrop-blur md:px-6 md:py-5">
        <div className="mx-auto max-w-3xl space-y-3">
          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          {/* Suggested chips - only show on the welcome screen */}
          {messages.length <= 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <Lightbulb className="h-3.5 w-3.5" />
                Try asking
              </span>
              {suggestedQuestions.map((q) => (
                <button
                  key={q.label}
                  onClick={() => handleSuggestedQuestion(q.label)}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/70 px-3 py-1.5 text-xs text-foreground/80 transition-all hover:border-primary/50 hover:bg-primary/10 hover:text-foreground"
                >
                  <span>{q.icon}</span>
                  <span>{q.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Input pill */}
          <div
            className={cn(
              "group relative flex items-end gap-2 rounded-2xl border border-border/70 bg-background/90 p-2 shadow-sm transition-all",
              "focus-within:border-primary/60 focus-within:shadow-md focus-within:shadow-primary/10 focus-within:ring-2 focus-within:ring-primary/20"
            )}
          >
            <textarea
              ref={textareaRef}
              placeholder="Share what's on your mind…"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              disabled={isLoading || isListening}
              rows={1}
              className="flex-1 resize-none bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none disabled:opacity-60"
            />

            <Button
              type="button"
              onClick={startListening}
              size="icon"
              variant="ghost"
              className={cn(
                "h-10 w-10 shrink-0 rounded-xl transition-all",
                isListening
                  ? "bg-destructive/15 text-destructive hover:bg-destructive/20"
                  : "text-muted-foreground hover:text-foreground"
              )}
              disabled={isLoading}
              aria-label={isListening ? "Stop listening" : "Voice input"}
            >
              {isListening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </Button>

            <Button
              type="button"
              onClick={() => handleSendMessage()}
              size="icon"
              className={cn(
                "h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-md shadow-primary/30 transition-all hover:shadow-lg hover:shadow-primary/40 disabled:opacity-50 disabled:shadow-none"
              )}
              disabled={isLoading || isListening || !newMessage.trim()}
              aria-label="Send"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>

          <p className="text-center text-[11px] text-muted-foreground/80">
            This AI offers general guidance and isn't a substitute for
            professional medical advice. In a crisis, please contact local
            emergency services.
          </p>
        </div>
      </div>
    </div>
  );
}
