import { NextResponse } from "next/server";

export async function POST(request: Request) {
  console.log("💬 LLM: New request to /api/chat");

  try {
    const body = await request.json();
    console.log("📦 LLM Body:", body);

    if (!body?.message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    console.log("🔑 Loaded GEMINI_API_KEY:", apiKey ? "YES" : "NO");

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini Key missing" },
        { status: 500 }
      );
    }

    const GEMINI_URL =
      "https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=" +
      apiKey;

    console.log("🌐 Gemini URL:", GEMINI_URL);

    const payload = {
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text:
                "You are a helpful and concise voice assistant. Keep responses VERY short (max 2 sentences). No emojis.\n\nUser: " +
                body.message,
            },
          ],
        },
      ],
    };

    console.log("📦 Payload:", JSON.stringify(payload, null, 2));

    const response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    console.log("📨 LLM Status:", response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ LLM Error Response:", errorText);
      return NextResponse.json(
        { error: "Gemini Error: " + errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log("📥 LLM Response:", JSON.stringify(data, null, 2));

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "I'm having trouble thinking right now.";

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("🔥 LLM Fatal Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
