"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Music, 
  Radio, 
  Play, 
  Sparkles, 
  Heart, 
  Loader2,
  ExternalLink,
  Brain
} from "lucide-react";
import { musicTherapyService, type MusicTherapyRecommendation } from "@/services/musicTherapy";
import { useToast } from "@/hooks/use-toast";

export function AIRecommendations() {
  const [emotion, setEmotion] = useState("");
  const [recommendations, setRecommendations] = useState<MusicTherapyRecommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Comprehensive list of emotions organized by category
  const emotionGroups = [
    {
      label: "Anxiety & Worry",
      emotions: [
        { value: "anxious", label: "😰 Anxious" },
        { value: "worried", label: "😟 Worried" },
        { value: "nervous", label: "😬 Nervous" },
        { value: "panic", label: "😱 Panicked" },
      ]
    },
    {
      label: "Stress & Overwhelm",
      emotions: [
        { value: "stressed", label: "😫 Stressed" },
        { value: "overwhelmed", label: "🤯 Overwhelmed" },
        { value: "burnout", label: "🔥 Burned Out" },
        { value: "pressured", label: "😤 Under Pressure" },
      ]
    },
    {
      label: "Sadness & Low Mood",
      emotions: [
        { value: "sad", label: "😢 Sad" },
        { value: "depressed", label: "😔 Depressed" },
        { value: "lonely", label: "🥺 Lonely" },
        { value: "hopeless", label: "😞 Hopeless" },
        { value: "down", label: "😿 Down" },
      ]
    },
    {
      label: "Tiredness & Sleep",
      emotions: [
        { value: "tired", label: "😴 Tired" },
        { value: "exhausted", label: "🥱 Exhausted" },
        { value: "sleepy", label: "💤 Sleepy" },
        { value: "restless", label: "🌙 Restless" },
      ]
    },
    {
      label: "Focus & Clarity",
      emotions: [
        { value: "unfocused", label: "🎯 Unfocused" },
        { value: "distracted", label: "🤔 Distracted" },
        { value: "foggy", label: "🌫️ Brain Fog" },
        { value: "unmotivated", label: "😑 Unmotivated" },
      ]
    },
    {
      label: "Anger & Frustration",
      emotions: [
        { value: "angry", label: "😠 Angry" },
        { value: "frustrated", label: "😤 Frustrated" },
        { value: "irritated", label: "😒 Irritated" },
        { value: "annoyed", label: "🙄 Annoyed" },
      ]
    }
  ];

  const getRecommendations = async () => {
    if (!emotion) {
      toast({
        title: "Please select an emotion",
        description: "Choose how you're feeling to get personalized recommendations.",
        variant: "destructive"
      });
      return;
    }

    try {
      setLoading(true);
      const data = await musicTherapyService.getRecommendations(emotion, 0.5);
      setRecommendations(data);
      toast({
        title: "Recommendations ready!",
        description: "AI has curated personalized content for you."
      });
    } catch (error) {
      console.error('Error getting recommendations:', error);
      toast({
        title: "Error",
        description: "Failed to get recommendations. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Last-resort URL builders: if a URL is somehow missing or blank we
  // construct a YouTube/Spotify search URL from the track title so the user
  // is never sent to about:blank or a broken link.
  const ytSearch = (q: string) =>
    `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  const spotifySearch = (q: string) =>
    `https://open.spotify.com/search/${encodeURIComponent(q)}`;

  const isUsableUrl = (url: string | undefined | null): url is string =>
    !!url && typeof url === "string" && /^https?:\/\//i.test(url.trim());

  const playTrack = (
    url: string | undefined,
    title: string,
    platform: "youtube" | "spotify" = "youtube",
    artist?: string
  ) => {
    let safeUrl = url;
    if (!isUsableUrl(safeUrl)) {
      const query = [title, artist].filter(Boolean).join(" ");
      safeUrl = platform === "spotify" ? spotifySearch(query) : ytSearch(query);
    }
    window.open(safeUrl, "_blank", "noopener,noreferrer");
    toast({
      title: "Now playing",
      description: title,
    });
  };

  return (
    <div className="space-y-6">
      {/* Input Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            AI-Powered Recommendations
          </CardTitle>
          <CardDescription>
            Tell us how you're feeling, and our AI will curate the perfect therapeutic audio content for you
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium">How are you feeling?</label>
            <Select value={emotion} onValueChange={setEmotion}>
              <SelectTrigger>
                <SelectValue placeholder="Select your current emotion" />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {emotionGroups.map((group) => (
                  <div key={group.label}>
                    <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground bg-muted/50">
                      {group.label}
                    </div>
                    {group.emotions.map((e) => (
                      <SelectItem key={e.value} value={e.value}>
                        {e.label}
                      </SelectItem>
                    ))}
                  </div>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button 
            className="w-full" 
            size="lg"
            onClick={getRecommendations}
            disabled={loading || !emotion}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating Recommendations...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Get AI Recommendations
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Recommendations Display */}
      {recommendations && (
        <div className="space-y-4">
          {/* AI Message */}
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <Brain className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <p className="text-sm">{recommendations.personalizedMessage}</p>
              </div>
            </CardContent>
          </Card>

          {/* Playlist Recommendation */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Music className="h-5 w-5" />
                Recommended Playlist
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold text-lg">{recommendations.playlist.name}</h3>
                  <p className="text-sm text-muted-foreground">{recommendations.playlist.description}</p>
                  <div className="flex gap-2 mt-2">
                    <Badge>{recommendations.playlist.category}</Badge>
                    <Badge variant="outline">{recommendations.playlist.duration}</Badge>
                  </div>
                </div>

                <div className="border rounded-lg p-3 bg-muted/30">
                  <p className="text-xs font-medium mb-2">Top Pick for You:</p>
                  <div className="space-y-3">
                    <div>
                      <p className="font-medium text-sm">{recommendations.playlist.recommendedTrack.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {recommendations.playlist.recommendedTrack.artist} • {recommendations.playlist.recommendedTrack.duration}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {recommendations.playlist.recommendedTrack.description}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        size="sm"
                        className="flex-1"
                        variant="default"
                        onClick={() => playTrack(
                          recommendations.playlist.recommendedTrack.youtubeUrl,
                          recommendations.playlist.recommendedTrack.title,
                          "youtube",
                          recommendations.playlist.recommendedTrack.artist
                        )}
                      >
                        <Play className="h-4 w-4 mr-1" />
                        YouTube
                      </Button>
                      <Button 
                        size="sm"
                        className="flex-1"
                        variant="outline"
                        onClick={() => playTrack(
                          recommendations.playlist.recommendedTrack.spotifyUrl,
                          recommendations.playlist.recommendedTrack.title,
                          "spotify",
                          recommendations.playlist.recommendedTrack.artist
                        )}
                      >
                        <Play className="h-4 w-4 mr-1" />
                        Spotify
                      </Button>
                    </div>
                  </div>
                </div>

                <Button className="w-full" variant="outline">
                  <Music className="mr-2 h-4 w-4" />
                  View Full Playlist
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Binaural Beats */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Radio className="h-5 w-5" />
                Binaural Beats
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold">{recommendations.binauralBeats.name}</h3>
                  <p className="text-sm text-muted-foreground">{recommendations.binauralBeats.description}</p>
                  <Badge variant="outline" className="mt-2">{recommendations.binauralBeats.frequency}</Badge>
                </div>

                {recommendations.binauralBeats.recommendedTrack && (
                  <div className="space-y-2">
                    <div>
                      <p className="font-medium text-sm">{recommendations.binauralBeats.recommendedTrack.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {recommendations.binauralBeats.recommendedTrack.frequency} • {recommendations.binauralBeats.recommendedTrack.duration}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        className="flex-1"
                        onClick={() => playTrack(
                          recommendations.binauralBeats.recommendedTrack.youtubeUrl,
                          recommendations.binauralBeats.recommendedTrack.title,
                          "youtube"
                        )}
                      >
                        <Play className="mr-2 h-4 w-4" />
                        YouTube
                      </Button>
                      <Button 
                        className="flex-1"
                        variant="outline"
                        onClick={() => playTrack(
                          recommendations.binauralBeats.recommendedTrack.spotifyUrl,
                          recommendations.binauralBeats.recommendedTrack.title,
                          "spotify"
                        )}
                      >
                        <Play className="mr-2 h-4 w-4" />
                        Spotify
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Guided Meditation */}
          {recommendations.guidedMeditation && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Heart className="h-5 w-5" />
                  Guided Meditation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold">{recommendations.guidedMeditation.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {recommendations.guidedMeditation.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      By {recommendations.guidedMeditation.instructor} • {recommendations.guidedMeditation.duration}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      className="flex-1"
                      onClick={() => playTrack(
                        recommendations.guidedMeditation.youtubeUrl,
                        recommendations.guidedMeditation.title,
                        "youtube",
                        recommendations.guidedMeditation.instructor
                      )}
                    >
                      <Play className="mr-2 h-4 w-4" />
                      YouTube
                    </Button>
                    <Button 
                      className="flex-1"
                      variant="outline"
                      onClick={() => playTrack(
                        recommendations.guidedMeditation.spotifyUrl,
                        recommendations.guidedMeditation.title,
                        "spotify",
                        recommendations.guidedMeditation.instructor
                      )}
                    >
                      <Play className="mr-2 h-4 w-4" />
                      Spotify
                    </Button>
                  </div>

                  {recommendations.allMeditations && recommendations.allMeditations.length > 1 && (
                    <div className="pt-2 border-t">
                      <p className="text-xs font-medium mb-2">More Options:</p>
                      <div className="space-y-2">
                        {recommendations.allMeditations.slice(1, 3).map((med) => (
                          <div key={med.id} className="flex items-center justify-between text-sm">
                            <div>
                              <p className="font-medium">{med.title}</p>
                              <p className="text-xs text-muted-foreground">{med.duration}</p>
                            </div>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => playTrack(med.url, med.title, "youtube", med.instructor)}
                            >
                              <Play className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {!recommendations && !loading && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Sparkles className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="font-medium mb-2">No recommendations yet</h3>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              Select your current emotion and intensity above to get personalized AI-curated music therapy recommendations
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
