const { google } = require('googleapis');
const axios = require('axios');

/**
 * Google Meet Service
 * Handles Google Meet meeting link creation
 */
class GoogleMeetService {
  constructor() {
    // In production, use OAuth2 with proper credentials
    // For now, we'll use a simple approach that generates Google Calendar events
    this.enabled = process.env.GOOGLE_OAUTH_ENABLED === 'true';

    if (this.enabled) {
      this.oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
      );

      // Set credentials if refresh token exists
      if (process.env.GOOGLE_REFRESH_TOKEN) {
        this.oauth2Client.setCredentials({
          refresh_token: process.env.GOOGLE_REFRESH_TOKEN
        });
      }
    }
  }

  /**
   * Create a Google Meet link for an appointment
   * @param {Object} appointmentData - Appointment details
   * @returns {Promise<string>} Meeting link
   */
  async createMeeting(appointmentData) {
    if (!this.enabled) {
      // Return a placeholder link if Google Meet is not configured
      console.log('Google Meet not configured, returning placeholder');
      return this.generatePlaceholderMeetLink(appointmentData);
    }

    try {
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      const event = {
        summary: `Consultation with ${appointmentData.patientName}`,
        description: `Mental health consultation\nPatient: ${appointmentData.patientName}\nConcern: ${appointmentData.mentalHealthConcern || 'General consultation'}`,
        start: {
          dateTime: new Date(appointmentData.appointmentDateTime).toISOString(),
          timeZone: 'UTC',
        },
        end: {
          dateTime: new Date(new Date(appointmentData.appointmentDateTime).getTime() + 60 * 60 * 1000).toISOString(), // 1 hour duration
          timeZone: 'UTC',
        },
        conferenceData: {
          createRequest: {
            requestId: `meet-${appointmentData.appointmentId}-${Date.now()}`,
            conferenceSolutionKey: {
              type: 'hangoutsMeet'
            }
          }
        },
        attendees: [
          { email: appointmentData.patientEmail },
          { email: appointmentData.doctorEmail }
        ],
      };

      const response = await calendar.events.insert({
        calendarId: 'primary',
        resource: event,
        conferenceDataVersion: 1,
        sendUpdates: 'all'
      });

      const meetLink = response.data.conferenceData?.entryPoints?.find(
        ep => ep.entryPointType === 'video'
      )?.uri;

      return meetLink || this.generatePlaceholderMeetLink(appointmentData);
    } catch (error) {
      console.error('Error creating Google Meet link:', error.message);
      return this.generatePlaceholderMeetLink(appointmentData);
    }
  }

  /**
   * Generate a placeholder meeting link when Google Meet is not available
   * @param {Object} appointmentData 
   * @returns {string} Placeholder meeting link
   */
  generatePlaceholderMeetLink(appointmentData) {
    // Return static Google Meet link for all meetings
    return 'https://meet.google.com/wzy-vvuv-nkp';
  }
}

/**
 * Cal.com Service
 * Handles Cal.com meeting link creation
 */
class CalComService {
  constructor() {
    this.apiKey = process.env.CALCOM_API_KEY;
    this.apiUrl = process.env.CALCOM_API_URL || 'https://api.cal.com/v1';
    this.enabled = !!this.apiKey;
  }

  /**
   * Create a Cal.com booking link
   * @param {Object} appointmentData 
   * @returns {Promise<string>} Booking link
   */
  async createMeeting(appointmentData) {
    if (!this.enabled) {
      console.log('Cal.com not configured, using fallback');
      return this.generatePlaceholderCalLink(appointmentData);
    }

    try {
      // Create a booking via Cal.com API
      const response = await axios.post(
        `${this.apiUrl}/bookings`,
        {
          eventTypeId: process.env.CALCOM_EVENT_TYPE_ID,
          start: new Date(appointmentData.appointmentDateTime).toISOString(),
          responses: {
            name: appointmentData.patientName,
            email: appointmentData.patientEmail,
            notes: appointmentData.mentalHealthConcern || ''
          },
          timeZone: 'UTC'
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.booking?.meetingUrl || this.generatePlaceholderCalLink(appointmentData);
    } catch (error) {
      console.error('Error creating Cal.com booking:', error.message);
      return this.generatePlaceholderCalLink(appointmentData);
    }
  }

  /**
   * Generate a placeholder Cal.com link
   * @param {Object} appointmentData 
   * @returns {string}
   */
  generatePlaceholderCalLink(appointmentData) {
    // Return doctor's Cal.com profile link if available
    const username = process.env.CALCOM_USERNAME || 'doctor';
    return `https://cal.com/${username}/consultation`;
  }
}

/**
 * Meeting Service Factory
 * Provides the appropriate meeting service based on configuration
 */
class MeetingService {
  constructor() {
    this.googleMeet = new GoogleMeetService();
    this.calCom = new CalComService();

    // Determine which service to use based on configuration
    this.preferredService = process.env.MEETING_SERVICE || 'google';
  }

  /**
   * Create a meeting link for an appointment
   * @param {Object} appointmentData 
   * @returns {Promise<Object>} { meetingLink, provider }
   */
  async createMeetingLink(appointmentData) {
    let meetingLink;
    let provider;

    try {
      if (this.preferredService === 'calcom' && this.calCom.enabled) {
        meetingLink = await this.calCom.createMeeting(appointmentData);
        provider = 'cal.com';
      } else if (this.preferredService === 'google' && this.googleMeet.enabled) {
        meetingLink = await this.googleMeet.createMeeting(appointmentData);
        provider = 'google-meet';
      } else {
        // Fallback: try Google Meet first, then Cal.com
        if (this.googleMeet.enabled) {
          meetingLink = await this.googleMeet.createMeeting(appointmentData);
          provider = 'google-meet';
        } else if (this.calCom.enabled) {
          meetingLink = await this.calCom.createMeeting(appointmentData);
          provider = 'cal.com';
        } else {
          // No service configured, generate a placeholder
          meetingLink = this.googleMeet.generatePlaceholderMeetLink(appointmentData);
          provider = 'placeholder';
        }
      }

      return {
        meetingLink,
        provider,
        success: true
      };
    } catch (error) {
      console.error('Error creating meeting link:', error);
      return {
        meetingLink: this.googleMeet.generatePlaceholderMeetLink(appointmentData),
        provider: 'placeholder',
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new MeetingService();
