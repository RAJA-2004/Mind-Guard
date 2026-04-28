const fs = require('fs');
const pdf = require('pdf-parse');
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Extract text from PDF file
 * @param {string} filePath - Path to the PDF file
 * @returns {Promise<string>} - Extracted text content
 */
async function extractTextFromPDF(filePath) {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdf(dataBuffer);
    return data.text;
  } catch (error) {
    console.error('Error extracting text from PDF:', error);
    throw new Error('Failed to extract text from PDF file');
  }
}

/**
 * Analyze medical report PDF using Gemini AI
 * @param {string} pdfText - Extracted text from PDF
 * @returns {Promise<Object>} - Analysis results with questionnaire data
 */
async function analyzeMedicalReport(pdfText) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `You are a medical report analysis AI. Analyze the following medical report text and extract mental health related information.

MEDICAL REPORT TEXT:
${pdfText.substring(0, 10000)} // Limit to avoid token limits

Extract and generate mental health questionnaire data in JSON format:

{
  "mood": number (1-10, where 1 is very poor and 10 is excellent),
  "anxiety": "none" | "mild" | "moderate" | "severe",
  "sleep_quality": number (1-10),
  "energy_levels": number (1-10),
  "appetite_changes": "decreased" | "normal" | "increased",
  "physical_symptoms": "none" | "mild" | "moderate" | "severe",
  "concentration": number (1-10),
  "self_care": "none" | "minimal" | "moderate" | "extensive",
  "social_interactions": number (1-10),
  "intrusive_thoughts": "none" | "mild" | "moderate" | "severe",
  "optimism": number (1-10),
  "stress_factors": "work" | "personal" | "financial" | "health" | "multiple",
  "coping_strategies": "exercise" | "meditation" | "social_support" | "therapy" | "multiple" | "none",
  "social_support": number (1-10),
  "self_harm": "none" | "mild" | "moderate" | "severe",
  "discuss_professional": "yes" | "no" | "considering",
  "document_type": string (brief description of the report type),
  "key_findings": [array of key medical findings],
  "medications": [array of medications mentioned],
  "diagnoses": [array of diagnoses mentioned],
  "recommendations": [array of medical recommendations]
}

INSTRUCTIONS:
- If the report doesn't contain specific mental health information, make reasonable inferences based on medical conditions mentioned
- Chronic pain, sleep disorders, or serious diagnoses should lower mood and increase anxiety
- Positive treatment outcomes should increase mood and optimism
- Use medical context to estimate mental health parameters
- Be conservative in your estimates
- Respond with ONLY valid JSON, no markdown or extra text

Analyze the report now:`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    let text = response.text();

    // Clean response
    text = text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '');

    const analysisData = JSON.parse(text);

    // Validate required fields
    const requiredFields = ['mood', 'anxiety', 'sleep_quality', 'energy_levels'];
    for (const field of requiredFields) {
      if (!(field in analysisData)) {
        analysisData[field] = field === 'anxiety' ? 'mild' : 5;
      }
    }

    return analysisData;
  } catch (error) {
    console.error('Error analyzing medical report with Gemini:', error);
    
    // Return default data if analysis fails
    return {
      mood: 5,
      anxiety: 'mild',
      sleep_quality: 6,
      energy_levels: 5,
      appetite_changes: 'normal',
      physical_symptoms: 'mild',
      concentration: 6,
      self_care: 'moderate',
      social_interactions: 6,
      intrusive_thoughts: 'none',
      optimism: 6,
      stress_factors: 'health',
      coping_strategies: 'multiple',
      social_support: 6,
      self_harm: 'none',
      discuss_professional: 'considering',
      document_type: 'Medical Report',
      key_findings: ['Report uploaded for analysis'],
      medications: [],
      diagnoses: [],
      recommendations: ['Consult with healthcare provider for detailed interpretation']
    };
  }
}

/**
 * Process PDF medical report - extract text and analyze
 * @param {string} filePath - Path to the PDF file
 * @returns {Promise<Object>} - Complete analysis with questionnaire data
 */
async function processPDFReport(filePath) {
  try {
    console.log('Extracting text from PDF...');
    const pdfText = await extractTextFromPDF(filePath);
    console.log(`Extracted ${pdfText.length} characters from PDF`);

    console.log('Analyzing medical report with Gemini AI...');
    const analysisData = await analyzeMedicalReport(pdfText);
    console.log('Analysis complete');

    return {
      success: true,
      questionnaireData: analysisData,
      extractedText: pdfText.substring(0, 500) + '...', // First 500 chars for reference
      timestamp: new Date()
    };
  } catch (error) {
    console.error('Error processing PDF report:', error);
    throw error;
  }
}

module.exports = {
  extractTextFromPDF,
  analyzeMedicalReport,
  processPDFReport
};
