import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  console.log("🎤 STT: Incoming audio request");

  try {
    const formData = await request.formData();
    const file = formData.get("file") as Blob;

    if (!file) {
      console.error("❌ STT: No audio file provided");
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    console.log("📦 STT: Audio Blob received:", file);

    const apiKey = process.env.ASSEMBLYAI_API_KEY;
    if (!apiKey) {
      console.error("❌ STT: Missing AssemblyAI API key");
      return NextResponse.json({ error: "AssemblyAI Key missing" }, { status: 500 });
    }

    const baseUrl = "https://api.assemblyai.com";
    const headers = { authorization: apiKey };

    // -----------------------------------
    // 1. Upload Audio
    // -----------------------------------
    console.log("⬆️ STT: Uploading audio to AssemblyAI...");

    const uploadRes = await fetch(`${baseUrl}/v2/upload`, {
      method: "POST",
      headers,
      body: file,
      signal: AbortSignal.timeout(30000), // 30s timeout
    });

    console.log("📨 STT Upload Response Status:", uploadRes.status);

    if (!uploadRes.ok) {
      const err = await uploadRes.text();
      console.error("❌ STT Upload Error:", err);
      throw new Error("Failed to upload audio to AssemblyAI");
    }

    const uploadJson = await uploadRes.json();
    console.log("⬆️ STT Upload JSON:", uploadJson);

    const audioUrl = uploadJson.upload_url;

    // -----------------------------------
    // 2. Start Transcription
    // -----------------------------------
    console.log("🧠 STT: Requesting transcription...");

    const transcriptRes = await fetch(`${baseUrl}/v2/transcript`, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        audio_url: audioUrl,
        speech_model: "universal",
      }),
      signal: AbortSignal.timeout(30000),
    });

    const transcriptJson = await transcriptRes.json();
    console.log("📝 STT Transcript Created:", transcriptJson);

    const transcriptId = transcriptJson.id;

    // -----------------------------------
    // 3. Polling Loop
    // -----------------------------------
    let status = "processing";
    let text = "";

    while (status !== "completed" && status !== "error") {
      console.log("⏳ STT: Polling transcript status...");

      await new Promise((r) => setTimeout(r, 1000));

      const pollRes = await fetch(`${baseUrl}/v2/transcript/${transcriptId}`, {
        headers,
        signal: AbortSignal.timeout(30000),
      });

      const pollJson = await pollRes.json();
      status = pollJson.status;

      console.log("📊 STT Poll Status:", status);

      if (status === "completed") {
        text = pollJson.text;
      } else if (status === "error") {
        throw new Error("Transcription failed: " + pollJson.error);
      }
    }

    console.log("✅ STT Completed:", text);

    return NextResponse.json({ text });

  } catch (error: any) {
    console.error("🔥 STT Fatal Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
