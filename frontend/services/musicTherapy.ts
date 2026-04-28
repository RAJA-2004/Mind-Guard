// API Configuration
const API_BASE_URL_FALLBACK = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';

export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: string;
  type: string;
  description: string;
  url: string;
  youtubeUrl?: string;
  spotifyUrl?: string;
  binauralFrequency: string | null;
}

export interface Playlist {
  id: string;
  name: string;
  category: string;
  description: string;
  duration: string;
  tracks: Track[];
  therapist: string;
  coverArt: string;
}

export interface BinauralBeat {
  name: string;
  description: string;
  frequency: string;
  benefits: string[];
  tracks: Array<{
    id: string;
    title: string;
    frequency: string;
    duration: string;
    url: string;
  }>;
}

export interface GuidedMeditation {
  id: string;
  title: string;
  duration: string;
  description: string;
  instructor: string;
  url: string;
  youtubeUrl?: string;
  spotifyUrl?: string;
}

export interface MusicTherapyRecommendation {
  emotion: string;
  intensity: number;
  personalizedMessage: string;
  aiPowered?: boolean;
  playlist: Playlist & { recommendedTrack: Track };
  binauralBeats: BinauralBeat & { recommendedTrack: any };
  guidedMeditation: GuidedMeditation;
  allMeditations: GuidedMeditation[];
}

class MusicTherapyService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = `${API_BASE_URL_FALLBACK}/api/music-therapy`;
  }

  private async getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : '',
    };
  }

  /**
   * Get personalized music therapy recommendations based on emotion
   */
  async getRecommendations(emotion: string, intensity: number = 0.5): Promise<MusicTherapyRecommendation> {
    try {
      const response = await fetch(`${this.baseUrl}/recommendations`, {
        method: 'POST',
        headers: await this.getAuthHeaders(),
        body: JSON.stringify({ emotion, intensity }),
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to get recommendations');
      }

      return data.data;
    } catch (error) {
      console.error('Error getting recommendations:', error);
      throw error;
    }
  }

  /**
   * Get all playlists or filter by category
   */
  async getPlaylists(category?: string): Promise<Playlist[]> {
    try {
      const url = category 
        ? `${this.baseUrl}/playlists?category=${category}`
        : `${this.baseUrl}/playlists`;
      
      const response = await fetch(url, {
        headers: await this.getAuthHeaders(),
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to get playlists');
      }

      return data.data;
    } catch (error) {
      console.error('Error getting playlists:', error);
      throw error;
    }
  }

  /**
   * Get a specific playlist by ID
   */
  async getPlaylist(playlistId: string): Promise<Playlist> {
    try {
      const response = await fetch(`${this.baseUrl}/playlists/${playlistId}`, {
        headers: await this.getAuthHeaders(),
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to get playlist');
      }

      return data.data;
    } catch (error) {
      console.error('Error getting playlist:', error);
      throw error;
    }
  }

  /**
   * Get binaural beats recommendations
   */
  async getBinauralBeats(waveType?: string): Promise<BinauralBeat | BinauralBeat[]> {
    try {
      const url = waveType 
        ? `${this.baseUrl}/binaural-beats?waveType=${waveType}`
        : `${this.baseUrl}/binaural-beats`;
      
      const response = await fetch(url, {
        headers: await this.getAuthHeaders(),
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to get binaural beats');
      }

      return data.data;
    } catch (error) {
      console.error('Error getting binaural beats:', error);
      throw error;
    }
  }

  /**
   * Get guided meditation tracks
   */
  async getGuidedMeditations(purpose?: string): Promise<GuidedMeditation[]> {
    try {
      const url = purpose 
        ? `${this.baseUrl}/guided-meditations?purpose=${purpose}`
        : `${this.baseUrl}/guided-meditations`;
      
      const response = await fetch(url, {
        headers: await this.getAuthHeaders(),
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to get guided meditations');
      }

      return data.data;
    } catch (error) {
      console.error('Error getting guided meditations:', error);
      throw error;
    }
  }

  /**
   * Get AI-curated daily mix
   */
  async getDailyMix() {
    try {
      const response = await fetch(`${this.baseUrl}/daily-mix`, {
        headers: await this.getAuthHeaders(),
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to get daily mix');
      }

      return data.data;
    } catch (error) {
      console.error('Error getting daily mix:', error);
      throw error;
    }
  }

  /**
   * Track a music therapy session
   */
  async trackSession(sessionData: {
    playlistId: string;
    trackId?: string;
    duration: number;
    completed: boolean;
  }) {
    try {
      const response = await fetch(`${this.baseUrl}/sessions/track`, {
        method: 'POST',
        headers: await this.getAuthHeaders(),
        body: JSON.stringify(sessionData),
      });

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to track session');
      }

      return data.data;
    } catch (error) {
      console.error('Error tracking session:', error);
      throw error;
    }
  }

  /**
   * Get session history
   */
  async getSessionHistory(limit: number = 10, skip: number = 0) {
    try {
      const response = await fetch(
        `${this.baseUrl}/sessions/history?limit=${limit}&skip=${skip}`,
        {
          headers: await this.getAuthHeaders(),
        }
      );

      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to get session history');
      }

      return data.data;
    } catch (error) {
      console.error('Error getting session history:', error);
      throw error;
    }
  }
}

export const musicTherapyService = new MusicTherapyService();
