// Server-side Gemini text-to-speech for DAVID. The API key never reaches the browser.
const MODEL = 'gemini-2.5-flash-preview-tts';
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
    // Use Gemini's documented generateContent TTS response shape.
    // Audio is returned as candidates[].content.parts[].inlineData.data.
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
            text: 'Read the following text exactly as written in a natural, confident adult masculine-sounding English voice. Use clear pronunciation and measured conversational pacing. Do not add, remove, or paraphrase words.\\n\\n' + text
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
      console.error('DAVID Gemini TTS error:', { status: response.status, detail, model: MODEL });
      return send(res, response.status === 429 ? 429 : 502, {
        error: detail,
        provider: 'Gemini TTS',
        model: MODEL
      });
    }

    const candidates = Array.isArray(data.candidates) ? data.candidates : [];
    const candidate = candidates[0];
    const parts = candidate?.content?.parts || [];
    const audioPart = parts.find(part => part.inlineData?.data);

    if (!audioPart) {
      const finishReason = candidate?.finishReason || 'unknown';
      console.error('DAVID Gemini TTS returned no inline audio:', {
        model: MODEL,
        finishReason,
        responseId: data.responseId,
        candidateCount: candidates.length
      });
      return send(res, 502, {
        error: 'Gemini returned no audio data (finish reason: ' + finishReason + ').',
        provider: 'Gemini TTS',
        model: MODEL,
        finishReason
      });
    }

    const providerMime = String(audioPart.inlineData.mimeType || 'audio/pcm;rate=24000').toLowerCase();
    const audioBytes = Buffer.from(audioPart.inlineData.data, 'base64');
    if (!audioBytes.length) return send(res, 502, { error: 'Gemini returned an empty audio payload.' });

    const isWav = providerMime.includes('wav') ||
      (audioBytes.length >= 12 && audioBytes.toString('ascii', 0, 4) === 'RIFF' &&
       audioBytes.toString('ascii', 8, 12) === 'WAVE');
    const wav = isWav ? audioBytes : pcmToWav(audioBytes);
    const encodedAudio = wav.toString('base64');

    if (encodedAudio.length > 4_000_000) {
      return send(res, 413, {
        error: 'This reply is too long for one audio response. Please shorten the question.'
      });
    }

    const pcmLength = isWav && wav.length >= 44 ? wav.readUInt32LE(40) : audioBytes.length;
    return send(res, 200, {
      audio: encodedAudio,
      mimeType: 'audio/wav',
      voice: VOICE,
      durationSeconds: Math.round((pcmLength / 2 / 24000) * 10) / 10,
      audioBytes: wav.length,
      providerMimeType: providerMime,
      model: MODEL
    });
  } catch (error) {
    console.error('DAVID Gemini TTS error:', error);
    return send(res, 502, { error: String(error.message || 'Gemini voice generation failed.'), provider: 'Gemini TTS', model: MODEL });
  }
};
