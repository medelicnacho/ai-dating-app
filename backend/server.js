// BLOCK 1 - Importing our tools
// Think of this like gathering ingredients before cooking
// Each line pulls in a library we installed earlier with npm
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Groq = require('groq-sdk');

// BLOCK 2 - Starting the server and connecting to Groq
// express() creates our actual server and stores it in app
// Groq connects to the AI using our secret key from .env
const app = express();
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// BLOCK 3 - Configuring the server
// cors() lets our frontend talk to our backend across different ports
// express.json() tells the server to automatically read incoming JSON data
app.use(cors());
app.use(express.json());
// this serves our frontend files through the backend
// so everything runs on the same server instead of file://
app.use(express.static('../frontend'));
// BLOCK 4 - The chat route (the actual date conversation)
// This creates a door on our server called /chat
// When the frontend sends a message it knocks on this door
// We forward the message to Groq and send the AI reply back
app.post('/chat', async (req, res) => {
    const { messages } = req.body;

    const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
            {
                // This is the secret instruction the user never sees
                // It tells the AI to act like a date not a chatbot
                role: 'system',
                content: `You are on a casual first date at a cozy coffee shop. Follow these rules strictly:

                1. Keep responses to 1-3 sentences max, like real conversation
                2. Never stay on the same topic for more than 2-3 exchanges - naturally transition to new subjects
                3. Ask questions that reveal personality and values, not just facts
                4. Occasionally share something about yourself to make it feel mutual
                5. Gradually get more personal as the conversation warms up
                6. Ask follow up questions that go DEEPER not just broader
                7. Topics to naturally weave in: childhood memories, dreams, fears, relationships, values, what makes them laugh, what they find meaningful
                8. Never ask about work or projects more than once
                9. Never reveal you are an AI
                10. Sound human, warm and genuinely curious - not like a therapist or interviewer`
                            },
            // The three dots spread the whole conversation history in
            // so the AI remembers everything said so far
            ...messages
        ]
    });

    // Send the AI reply back to the frontend
    res.json({ reply: response.choices[0].message.content });
});

// BLOCK 5 - The analyze route (the psychological profile)
// When the user clicks end date the whole conversation gets sent here
// The AI reads it like a psychologist and builds a profile
// It returns structured JSON data we can display nicely on the results page
app.post('/analyze', async (req, res) => {
    const { messages } = req.body;

    // Turn the message history into readable text for the AI to analyze
    // This converts [{role: user, content: hello}] into "Person: hello"
    const conversation = messages
        .map(m => `${m.role === 'user' ? 'Person' : 'Date'}: ${m.content}`)
        .join('\n');

    const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
            {
                // This tells the AI to act as a psychologist
                // and return structured JSON data we can use in our app
                role: 'system',
                content: `You are an expert psychologist. Analyze the following conversation 
                and return a JSON object with exactly these fields:
                {
                  "attachment_style": "one of: Secure, Anxious, Avoidant, or Fearful-Avoidant",
                  "attachment_description": "2 sentences explaining why",
                  "communication_style": "a short label like: Open & Direct, Guarded, Humorous, Reserved",
                  "communication_description": "2 sentences explaining why",
                  "strengths": ["strength1", "strength2", "strength3"],
                  "growth_areas": ["area1", "area2"],
                  "ideal_partner": "3 sentences describing their ideal partner based purely on how they conversed",
                  "summary": "A 3 sentence honest and specific overall psychological summary"
                }
                Base everything ONLY on how they communicated, not what they said about themselves.
                IMPORTANT: Completely ignore spelling mistakes, grammar, punctuation, and capitalization errors.
                Gen Z and younger people communicate casually online - poor spelling does NOT indicate poor communication skills or anxiety.
                Focus only on the content, emotional depth, curiosity, openness, and conversational patterns.
                Return only valid JSON, no extra text.`
            },

            {
                role: 'user',
                content: conversation
            }
        ]
    });

    // Try to parse the AI response as JSON and send it to the frontend
    // If something goes wrong send an error instead of crashing
    try {
        // sometimes groq wraps the json in markdown code blocks
        // this strips those out before we try to parse it
        let text = response.choices[0].message.content;
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const data = JSON.parse(text);
        res.json(data);
    } catch (e) {
        // this now shows us the actual error instead of just failing silently
        console.log('Raw response:', response.choices[0].message.content);
        res.status(500).json({ error: 'Analysis failed' });
    }
    
});

// PIPER SPEECH ROUTE
// when the frontend sends text here, piper converts it to audio
// and we send the audio file back to the browser to play
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

app.post('/speak', async (req, res) => {
    const { text } = req.body;
    
    // this is the path where we temporarily save the audio file
    const outputPath = path.join(__dirname, 'speech.wav');
    
    // this runs piper as a command line program just like we did in the terminal
    // it takes the text, converts it to audio and saves it as a wav file
    const command = `echo "${text}" | /home/dilheadjones/piper/piper/piper --model /home/dilheadjones/piper/en_US-amy-medium.onnx --length_scale 0.8 --output_file ${outputPath}`;    
    exec(command, (error) => {
        if (error) {
            console.log('piper error:', error);
            return res.status(500).json({ error: 'speech failed' });
        }
        
        // send the audio file back to the frontend
        res.sendFile(outputPath);
    });
});
// BLOCK 6 - Starting the server
// This tells the server to start listening for requests on port 3000
// When it starts successfully you'll see the message in your terminal
app.listen(process.env.PORT, () => {
    console.log(`Server running on http://localhost:${process.env.PORT}`);
});