// Server-side Gemini text-to-speech for DAVID. The API key never reaches the browser.
const MODEL = 'gemini-3.1-flash-tts-preview';
const VOICE = 'Charon'; // Gemini's prebuilt masculine, informative voice.

function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(status).json(body);
}

function pcmToWav(pcm) {
  // Gemini TTS returns 24 kHz, mono, signed 16-bit little-endian PCM.
  // Preserve the native format for reliable browser decoding.
  const header = Buffer.alloc(44);
  const sampleRate = 24000, channels = 1, bitsPerSample = 16;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * channels * bitsPerSample / 8, 28);
  header.writeUInt16LE(channels * bitsPerSample / 8, 32);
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
    // Gemini TTS is served through the Interactions API, not generateContent.
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        model: MODEL,
        input: 'Read this complete response exactly as written in a natural, confident adult masculine-sounding English voice with clear pronunciation and measured conversational pacing. Do not add or omit words.\\n\\n' + text,
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice: VOICE }]
        }
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error?.message || data.message || 'Gemini speech generation failed.';
      console.error('DAVID Gemini Interactions TTS error:', { status: response.status, detail });
      return send(res, response.status === 429 ? 429 : 502, {
        error: detail,
        provider: 'Gemini Interactions TTS',
        model: MODEL
      });
    }

    const audioData = data.output_audio?.data;
    if (!audioData) {
      console.error('DAVID TTS response did not contain output_audio:', JSON.stringify(data).slice(0, 1800));
      return send(res, 502, {
        error: 'Gemini completed the request but returned no output_audio data.',
        model: MODEL
      });
    }

    // The Interactions TTS endpoint returns a complete WAV payload.
    const wav = Buffer.from(audioData, 'base64');
    if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') {
      console.error('DAVID TTS returned unexpected audio format:', {
        mimeType: data.output_audio?.mime_type,
        bytes: wav.length
      });
      return send(res, 502, {
        error: 'Gemini returned audio in an unexpected format. Expected WAV.',
        mimeType: data.output_audio?.mime_type || 'unknown'
      });
    }

    if (audioData.length > 4_000_000) {
      return send(res, 413, {
        error: 'This reply is too long for one audio response. Please shorten the question so DAVID can speak the complete answer.'
      });
    }

    const dataSize = wav.readUInt32LE(40);
    const sampleRate = wav.readUInt32LE(24);
    const channels = wav.readUInt16LE(22);
    const bitsPerSample = wav.readUInt16LE(34);
    const bytesPerSecond = sampleRate * channels * bitsPerSample / 8;

    return send(res, 200, {
      audio: audioData,
      mimeType: data.output_audio?.mime_type || 'audio/wav',
      voice: VOICE,
      durationSeconds: bytesPerSecond ? Math.round((dataSize / bytesPerSecond) * 10) / 10 : null,
      audioBytes: wav.length
    });
  } catch (error) {
    console.error('DAVID Gemini TTS error:', error);
    return send(res, 502, { error: String(error.message || 'Gemini voice generation failed.'), provider: 'Gemini TTS', model: MODEL });
  }
};
