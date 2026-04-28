const { GoogleGenerativeAI } = require("@google/generative-ai");

// Initialize the Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "AIzaSyBaeGUXnfwpFAopDXK4NXH53QgK44lz8Vo");

/**
 * Analyze health questionnaire responses using Gemini AI
 * @param {Object} questionnaireData - The validated questionnaire data
 * @returns {Promise<Object>} - Analysis results with insights, recommendations, and risk assessment
 */
async function analyzeHealthQuestionnaire(questionnaireData) {
    try {
        // Use gemini-2.5-flash for accurate mental health analysis
        // Rate limits: 5 RPM, 250K TPM, 20 RPD - balanced for production use
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

        // Construct a detailed prompt for analysis
        const prompt = `You are a professional mental health assessment AI. Analyze the following mental health questionnaire responses and provide a comprehensive analysis in JSON format.

**Questionnaire Responses:**
- Overall Mood (1-10): ${questionnaireData.mood}
- Anxiety Level: ${questionnaireData.anxiety}
- Sleep Quality (1-10): ${questionnaireData.sleep_quality}
- Energy Levels (1-10): ${questionnaireData.energy_levels}
- Physical Symptoms: ${questionnaireData.physical_symptoms}
- Concentration (1-10): ${questionnaireData.concentration}
- Self-Care Activities: ${questionnaireData.self_care}
- Social Interactions (1-10): ${questionnaireData.social_interactions}
- Intrusive Thoughts: ${questionnaireData.intrusive_thoughts}
- Optimism (1-10): ${questionnaireData.optimism}
- Stress Factors: ${questionnaireData.stress_factors}
- Coping Strategies: ${questionnaireData.coping_strategies}
- Social Support (1-10): ${questionnaireData.social_support}
- Self-Harm Thoughts: ${questionnaireData.self_harm}
- Discussion with Professional: ${questionnaireData.discuss_professional}

Provide your analysis in the following JSON format (respond with ONLY valid JSON, no markdown or other text):
{
  "emotional_overview": {
    "primary_emotion": "string (e.g., 'neutral', 'positive', 'negative', 'anxious', 'depressed')",
    "emotion_intensity": "number (0-10)",
    "overall_assessment": "string (brief 1-2 sentence summary)"
  },
  "risk_analysis": {
    "low_risk_factors": ["array of strings"],
    "moderate_risk_factors": ["array of strings"],
    "high_risk_factors": ["array of strings"],
    "crisis_indicators": ["array of strings if any, empty array otherwise"],
    "overall_risk_level": "string (low/moderate/high/crisis)"
  },
  "anxiety_assessment": {
    "current_level": "string (none/mild/moderate/severe)",
    "trend": "string (improving/stable/worsening)",
    "contributing_factors": ["array of strings"],
    "severity_percentage": "number (0-100)"
  },
  "stress_assessment": {
    "current_level": "string (low/moderate/high)",
    "status": "string (improving/stable/worsening)",
    "main_stressors": ["array of strings"],
    "coping_effectiveness": "string (ineffective/somewhat effective/effective)",
    "severity_percentage": "number (0-100)"
  },
  "mood_stability": {
    "status": "string (stable/fluctuating/declining)",
    "patterns": ["array of identified patterns"],
    "detail": "string (2-3 sentence explanation)"
  },
  "mental_health_indicators": {
    "depression_indicators": ["array of strings"],
    "anxiety_indicators": ["array of strings"],
    "other_concerns": ["array of strings"]
  },
  "recommendations": {
    "immediate_actions": ["array of 2-3 immediate recommendations"],
    "therapy_suggestions": ["array of 2-3 therapy types or approaches"],
    "lifestyle_changes": ["array of 3-4 lifestyle recommendations"],
    "self_care_activities": ["array of 3-4 specific activities"],
    "professional_help_recommended": "boolean"
  },
  "insights": {
    "strengths": ["array of positive aspects identified"],
    "areas_for_improvement": ["array of areas needing attention"],
    "key_observations": ["array of 3-5 key insights"]
  }
}

Important: Respond with ONLY the JSON object, no additional text or markdown formatting.`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Clean the response text to extract JSON
        let jsonText = text.trim();
        // Remove markdown code blocks if present
        jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');

        try {
            const analysis = JSON.parse(jsonText);
            return analysis;
        } catch (parseError) {
            console.error("Failed to parse Gemini response as JSON:", text);
            // Return a fallback structured response
            return createFallbackAnalysis(questionnaireData);
        }

    } catch (error) {
        console.error("Error calling Gemini API:", error);
        // Return fallback analysis on error
        return createFallbackAnalysis(questionnaireData);
    }
}

/**
 * Generate personalized recommendations using Gemini AI
 * @param {Object} analysisResults - Results from health analysis
 * @param {Object} questionnaireData - Original questionnaire data
 * @returns {Promise<Object>} - Personalized recommendations
 */
async function generateRecommendations(analysisResults, questionnaireData) {
    try {
        // Use gemini-2.5-flash for consistent quality recommendations
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

        const prompt = `Based on the mental health assessment analysis, generate specific, actionable recommendations.

**Analysis Summary:**
- Overall Risk Level: ${analysisResults.risk_analysis?.overall_risk_level || 'moderate'}
- Primary Emotion: ${analysisResults.emotional_overview?.primary_emotion || 'neutral'}
- Anxiety Level: ${analysisResults.anxiety_assessment?.current_level || questionnaireData.anxiety}
- Stress Level: ${analysisResults.stress_assessment?.current_level || 'moderate'}
- Mood: ${questionnaireData.mood}/10
- Self-Care: ${questionnaireData.self_care}

Provide recommendations in the following JSON format (respond with ONLY valid JSON):
{
  "articles": [
    {
      "title": "string",
      "type": "string (e.g., 'Article', 'Guide', 'Research')",
      "duration": "string (e.g., '5 min read')",
      "description": "string (1-2 sentences)",
      "action": {
        "label": "string (e.g., 'Read Article')",
        "url": "string (Use real URLs from trusted sources like: https://www.mind.org.uk, https://www.nhs.uk/mental-health, https://www.mentalhealth.gov, https://www.psychiatry.org, https://www.nimh.nih.gov, https://www.helpguide.org)"
      }
    }
  ],
  "videos": [
    {
      "title": "string",
      "type": "string (e.g., 'Video', 'Tutorial', 'Guided Session')",
      "duration": "string (e.g., '10 minutes')",
      "description": "string (1-2 sentences)",
      "action": {
        "label": "string (e.g., 'Watch Video')",
        "url": "string (Use real YouTube URLs. Search for relevant videos on YouTube and provide actual video links like: https://www.youtube.com/watch?v=... or search URLs like https://www.youtube.com/results?search_query=guided+meditation+for+anxiety)"
      }
    }
  ],
  "wellness": {
    "lifestyle": [
      {
        "title": "string",
        "type": "string (e.g., 'Daily Routine', 'Habit')",
        "duration": "string (e.g., 'Ongoing')",
        "description": "string (1-2 sentences)",
        "steps": ["array of 3-5 specific steps"]
      }
    ],
    "exercises": [
      {
        "title": "string",
        "type": "string (e.g., 'Physical Exercise', 'Breathing Exercise')",
        "duration": "string (e.g., '15 minutes')",
        "description": "string (1-2 sentences)",
        "routine": ["array of 3-5 exercise steps"]
      }
    ],
    "mindfulness": [
      {
        "title": "string",
        "type": "string (e.g., 'Meditation', 'Mindfulness Practice')",
        "duration": "string (e.g., '10 minutes')",
        "description": "string (1-2 sentences)",
        "techniques": ["array of 3-5 specific techniques"]
      }
    ],
    "natural_remedies": [
      {
        "title": "string",
        "type": "string (e.g., 'Herbal Remedy', 'Natural Supplement')",
        "description": "string (1-2 sentences)",
        "remedies": ["array of 3-5 natural remedies in plain text format without any markdown symbols like ** or __. Example: 'Chamomile tea before bed for relaxation' instead of '**Chamomile tea:** before bed'"],
        "disclaimer": "Always consult with a healthcare professional before trying new remedies"
      }
    ]
  }
}

Generate 2-3 items for articles and videos, and 1-2 items for each wellness category. Make them specific to the user's condition.

IMPORTANT FORMATTING RULES:
1. For remedies, steps, routine, and techniques arrays: Use PLAIN TEXT ONLY - NO markdown symbols (**, __, etc.)
2. For video URLs: Use actual YouTube video URLs in format https://www.youtube.com/watch?v=VIDEO_ID
   Example valid video IDs: inpok4MKVLM (guided meditation), Jyy0ra2WcQQ (breathing exercises), 86HUcX8ZtAk (relaxation)
3. Respond with ONLY the JSON object, no additional text or markdown formatting.`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Clean the response
        let jsonText = text.trim();
        jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');

        try {
            const recommendations = JSON.parse(jsonText);
            return recommendations;
        } catch (parseError) {
            console.error("Failed to parse recommendations JSON:", text);
            return createFallbackRecommendations(questionnaireData);
        }

    } catch (error) {
        console.error("Error generating recommendations:", error);
        return createFallbackRecommendations(questionnaireData);
    }
}

/**
 * Create fallback analysis when Gemini API fails
 */
function createFallbackAnalysis(data) {
    const moodScore = data.mood;
    const anxietyLevel = data.anxiety;
    const stressLevel = data.physical_symptoms;

    return {
        emotional_overview: {
            primary_emotion: moodScore >= 7 ? 'positive' : moodScore >= 4 ? 'neutral' : 'negative',
            emotion_intensity: moodScore,
            overall_assessment: `Based on your responses, you're experiencing ${moodScore >= 7 ? 'positive' : moodScore >= 4 ? 'moderate' : 'low'} mood with ${anxietyLevel} anxiety levels.`
        },
        risk_analysis: {
            low_risk_factors: moodScore >= 7 ? ['Good mood', 'Positive outlook'] : [],
            moderate_risk_factors: anxietyLevel === 'moderate' ? ['Moderate anxiety'] : [],
            high_risk_factors: data.self_harm !== 'none' ? ['Self-harm thoughts present'] : [],
            crisis_indicators: data.self_harm === 'severe' || data.anxiety === 'severe' ? ['Immediate attention needed'] : [],
            overall_risk_level: data.self_harm !== 'none' || data.anxiety === 'severe' ? 'high' : anxietyLevel === 'moderate' ? 'moderate' : 'low'
        },
        anxiety_assessment: {
            current_level: anxietyLevel,
            trend: 'stable',
            contributing_factors: [data.stress_factors],
            severity_percentage: anxietyLevel === 'none' ? 10 : anxietyLevel === 'mild' ? 30 : anxietyLevel === 'moderate' ? 60 : 90
        },
        stress_assessment: {
            current_level: moodScore >= 7 ? 'low' : moodScore >= 4 ? 'moderate' : 'high',
            status: data.self_care === 'extensive' ? 'improving' : 'stable',
            main_stressors: [data.stress_factors],
            coping_effectiveness: data.self_care === 'extensive' ? 'effective' : data.self_care === 'moderate' ? 'somewhat effective' : 'ineffective',
            severity_percentage: Math.round((10 - moodScore) * 10)
        },
        mood_stability: {
            status: moodScore >= 5 ? 'stable' : 'fluctuating',
            patterns: [`Mood level at ${moodScore}/10`],
            detail: `Your current mood indicates ${moodScore >= 5 ? 'relative stability' : 'some fluctuations'} in emotional well-being.`
        },
        mental_health_indicators: {
            depression_indicators: moodScore < 4 ? ['Low mood', 'Reduced energy'] : [],
            anxiety_indicators: anxietyLevel !== 'none' ? [`${anxietyLevel} anxiety`] : [],
            other_concerns: data.intrusive_thoughts !== 'none' ? ['Intrusive thoughts'] : []
        },
        recommendations: {
            immediate_actions: ['Practice deep breathing', 'Maintain regular sleep schedule'],
            therapy_suggestions: ['Cognitive Behavioral Therapy', 'Mindfulness-based therapy'],
            lifestyle_changes: ['Regular exercise', 'Balanced diet', 'Social connection', 'Sleep hygiene'],
            self_care_activities: ['Meditation', 'Journaling', 'Nature walks', 'Creative activities'],
            professional_help_recommended: data.self_harm !== 'none' || data.anxiety === 'severe'
        },
        insights: {
            strengths: data.social_support >= 7 ? ['Strong social support'] : [],
            areas_for_improvement: ['Stress management', 'Self-care routines'],
            key_observations: [`Mood level: ${moodScore}/10`, `Anxiety: ${anxietyLevel}`, `Sleep quality: ${data.sleep_quality}/10`]
        }
    };
}

/**
 * Create fallback recommendations
 */
function createFallbackRecommendations(data) {
    return {
        articles: [
            {
                title: "Understanding Your Mental Health",
                type: "Guide",
                duration: "5 min read",
                description: "Learn about common mental health patterns and how to recognize them.",
                action: {
                    label: "Read Guide",
                    url: "https://www.mind.org.uk/information-support/types-of-mental-health-problems/"
                }
            },
            {
                title: "Managing Anxiety Effectively",
                type: "Article",
                duration: "7 min read",
                description: "Evidence-based strategies for managing anxiety in daily life.",
                action: {
                    label: "Read Article",
                    url: "https://www.nhs.uk/mental-health/conditions/generalised-anxiety-disorder/self-help/"
                }
            },
            {
                title: "Coping with Stress",
                type: "Guide",
                duration: "6 min read",
                description: "Practical tips and techniques to help you manage stress.",
                action: {
                    label: "Read Guide",
                    url: "https://www.helpguide.org/articles/stress/stress-management.htm"
                }
            }
        ],
        videos: [
            {
                title: "Guided Meditation for Anxiety and Stress",
                type: "Video",
                duration: "10 minutes",
                description: "A calming guided meditation designed to reduce anxiety and stress.",
                action: {
                    label: "Watch Now",
                    url: "https://www.youtube.com/watch?v=inpok4MKVLM"
                }
            },
            {
                title: "5-Minute Breathing Exercise for Anxiety Relief",
                type: "Tutorial",
                duration: "5 minutes",
                description: "Quick and effective breathing techniques to calm your mind and body.",
                action: {
                    label: "Watch Video",
                    url: "https://www.youtube.com/watch?v=tybOi4hjZFQ"
                }
            },
            {
                title: "Progressive Muscle Relaxation",
                type: "Exercise",
                duration: "15 minutes",
                description: "Full body relaxation technique to release tension and promote calm.",
                action: {
                    label: "Watch Video",
                    url: "https://www.youtube.com/watch?v=86HUcX8ZtAk"
                }
            }
        ],
        wellness: {
            lifestyle: [
                {
                    title: "Daily Wellness Routine",
                    type: "Daily Routine",
                    duration: "Ongoing",
                    description: "Build a consistent routine to support your mental health.",
                    steps: [
                        "Wake up at the same time each day",
                        "Practice morning gratitude",
                        "Take regular breaks throughout the day",
                        "Maintain a consistent sleep schedule"
                    ]
                }
            ],
            exercises: [
                {
                    title: "Stress-Relief Exercise Routine",
                    type: "Physical Exercise",
                    duration: "15 minutes",
                    description: "Simple exercises to release tension and boost mood.",
                    routine: [
                        "5 minutes of light stretching",
                        "5 minutes of walking or gentle cardio",
                        "5 minutes of deep breathing exercises"
                    ]
                }
            ],
            mindfulness: [
                {
                    title: "Basic Mindfulness Meditation",
                    type: "Meditation",
                    duration: "10 minutes",
                    description: "A beginner-friendly meditation practice for daily calm.",
                    techniques: [
                        "Find a quiet, comfortable space",
                        "Focus on your breath",
                        "Observe thoughts without judgment",
                        "Gradually return to the present moment"
                    ]
                }
            ],
            natural_remedies: [
                {
                    title: "Natural Stress Relief",
                    type: "Natural Remedies",
                    description: "Natural approaches to support mental well-being.",
                    remedies: [
                        "Chamomile tea for relaxation",
                        "Lavender aromatherapy",
                        "Regular sunlight exposure",
                        "Omega-3 rich foods"
                    ],
                    disclaimer: "Always consult with a healthcare professional before trying new remedies"
                }
            ]
        }
    };
}

module.exports = {
    analyzeHealthQuestionnaire,
    generateRecommendations
};
