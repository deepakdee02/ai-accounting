import dotenv from "dotenv";
dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
  console.error("❌ GEMINI_API_KEY not found in .env file.");
  process.exit(1);
}

async function listModels() {
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models",
      {
        headers: {
          "Authorization": `Bearer ${API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("✅ Available Gemini Models:");
    data.models.forEach((m: any) => {
      console.log(`🧩 ${m.name} — ${m.displayName || "No display name"}`);
    });
  } catch (error) {
    console.error("❌ Error fetching models:", error);
  }
}

listModels();
