import { NextResponse } from "next/server";

export async function POST(request: Request) {
  console.log("🔊 TTS: New request to /api/tts");

  try {
    // Parse JSON body safely
    const body = await request.json().catch((err) => {
      console.error("❌ TTS: Invalid JSON body:", err);
      return null;
    });

    console.log("📦 TTS Body:", body);

    if (!body || !body.text) {
      console.error("❌ TTS: Missing 'text'");
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const apiKey = process.env.MURF_API_KEY;
    console.log("🔑 TTS API Key Loaded:", apiKey ? "YES" : "NO");

    if (!apiKey) {
      console.error("❌ TTS Missing Murf Key");
      return NextResponse.json(
        { error: "Murf API key missing" },
        { status: 500 }
      );
    }

    const payload = {
      voiceId: "en-US-matthew",
      text: body.text,
      multiNativeLocale: "en-US",
      model: "FALCON",
      format: "MP3",
      sampleRate: 24000,
      channelType: "MONO",
    };

    console.log("📦 TTS Payload:", JSON.stringify(payload, null, 2));

    const res = await fetch("https://global.api.murf.ai/v1/speech/stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify(payload),
    });

    console.log("📨 TTS Status:", res.status);

    if (!res.ok) {
      const err = await res.text();
      console.error("❌ TTS Error Response:", err);
      return NextResponse.json({ error: err }, { status: res.status });
    }

    console.log("🔊 TTS Stream Ready ✔");

    // Stream the audio back as MP3
    return new NextResponse(res.body, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("🔥 TTS Fatal Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
