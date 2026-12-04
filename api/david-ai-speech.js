// Server-side Gemini text-to-speech for DAVID. The API key never reaches the browser.
const MODEL = 'gemini-2.5-flash-preview-tts';
const VOICE = 'Charon'; // Gemini's prebuilt masculine, informative voice.

function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(status).json(body);
}

function pcmToWav(pcm, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * bitsPerSample / 8;
  const blockAlign = channels * bitsPerSample / 8;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return send(res, 403, { error: 'Request origin not allowed.' });
    } catch (_) {
      return send(res, 403, { error: 'Invalid request origin.' });
    }
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return send(res, 400, { error: 'Speech text is required.' });
  if (text.length > 3000) return send(res, 413, { error: 'Speech text is too long.' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return send(res, 503, { error: 'Gemini voice is not configured. Add GEMINI_API_KEY in Vercel.' });

  try {
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{
            text: 'Read the following response exactly as written. Use a natural, confident, warm adult masculine voice, with clear neutral English pronunciation and conversational pacing. Do not add, remove, or paraphrase words.\n\n' + text
          }]
        }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: VOICE }
            }
          }
        }
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error?.message || 'Gemini speech generation failed.';
      const status = response.status === 429 ? 429 : 502;
      return send(res, status, { error: detail });
    }

    const audioPart = (data.candidates || [])
      .flatMap(candidate => candidate.content?.parts || [])
      .find(part => part.inlineData?.data);

    if (!audioPart) return send(res, 502, { error: 'Gemini returned no audio for this response.' });

    // Gemini TTS returns raw 24 kHz, 16-bit, mono PCM audio.
    const pcm = Buffer.from(audioPart.inlineData.data, 'base64');
    if (!pcm.length) return send(res, 502, { error: 'Gemini returned an empty audio stream.' });
    const wav = pcmToWav(pcm);

    return send(res, 200, {
      audio: wav.toString('base64'),
      mimeType: 'audio/wav',
      voice: VOICE
    });
  } catch (error) {
    return send(res, 502, { error: 'Gemini voice generation is temporarily unavailable.' });
  }
};
