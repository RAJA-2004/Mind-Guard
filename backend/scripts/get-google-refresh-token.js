/**
 * Helper script to get Google OAuth refresh token
 * Run this script once to obtain a refresh token for Google Calendar API access
 */

const { google } = require('googleapis');
const readline = require('readline');
require('dotenv').config();

// OAuth2 configuration
const SCOPES = ['https://www.googleapis.com/auth/calendar'];

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/auth/google/callback'
);

/**
 * Get authorization URL
 */
function getAuthUrl() {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent', // Force consent screen to get refresh token
  });
  
  console.log('\n=== Google OAuth Setup ===\n');
  console.log('1. Open this URL in your browser:');
  console.log('\n' + authUrl + '\n');
  console.log('2. Authorize the application');
  console.log('3. Copy the authorization code from the URL (after ?code=)');
  console.log('4. Paste the code below:\n');
  
  return authUrl;
}

/**
 * Get tokens from authorization code
 */
async function getTokens(code) {
  try {
    const { tokens } = await oauth2Client.getToken(code);
    return tokens;
  } catch (error) {
    console.error('Error retrieving tokens:', error.message);
    throw error;
  }
}

/**
 * Main function
 */
async function main() {
  // Check if required env vars are set
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.error('\nError: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set in .env file\n');
    console.error('Please add the following to your backend/.env file:');
    console.error('GOOGLE_CLIENT_ID=your-client-id');
    console.error('GOOGLE_CLIENT_SECRET=your-client-secret');
    console.error('GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback\n');
    process.exit(1);
  }
  
  // Generate auth URL
  getAuthUrl();
  
  // Get authorization code from user
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  rl.question('Enter authorization code: ', async (code) => {
    try {
      const tokens = await getTokens(code);
      
      console.log('\n=== Success! ===\n');
      console.log('Add the following to your backend/.env file:\n');
      console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`);
      console.log(`GOOGLE_OAUTH_ENABLED=true`);
      console.log('\n=== Tokens (for reference) ===\n');
      console.log('Access Token:', tokens.access_token);
      console.log('Refresh Token:', tokens.refresh_token);
      console.log('Expiry Date:', new Date(tokens.expiry_date).toISOString());
      console.log('\nNote: The access token expires, but the refresh token can be used to get new access tokens.\n');
    } catch (error) {
      console.error('\nError getting tokens:', error.message);
      console.error('Please try again with a fresh authorization code.\n');
    }
    
    rl.close();
    process.exit(0);
  });
}

// Run the script
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { getAuthUrl, getTokens };
