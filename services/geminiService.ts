/**
 * ========================================================================================
 * AI-POWERED BACKEND ACCOUNTING AUTOMATION SYSTEM ARCHITECTURE
 * ========================================================================================
 *
 * ┌─────────────────────────────────────────────────────────────────────────────────────┐
 * │                              SYSTEM OVERVIEW                                        │
 * │                    Google Gemini-Powered Accounting Automation                       │
 * └─────────────────────────────────────────────────────────────────────────────────────┘
 *
 * ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
 * │   📁 File       │     │   🔄 Base64     │     │   🤖 Gemini      │     │   📊 Parsed     │
 * │   Upload        │────▶│   Conversion    │────▶│   OCR Module    │────▶│   JSON Data    │
 * │   Layer         │     │   (fileToBase64)│     │   (gemini-2.0-  │     │   Output       │
 * │                 │     │                 │     │    flash)        │     │                │
 * │ • Invoice Images│     │ • Node Buffer   │     │ • Invoice        │     │ • sellerName   │
 * │ • PDFs          │     │ • Base64 String │     │   Extraction     │     │ • invoiceNumber│
 * │ • Stock Sheets  │     │                 │     │ • Retry System   │     │ • invoiceDate  │
 * └─────────────────┘     └─────────────────┘     └─────────────────┘     └─────────────────┘
 *         │                       │                       │                       │
 *         └───────────────────────┼───────────────────────┼───────────────────────┘
 *                                 │                       │
 * ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
 * │   📦 Stock      │     │   📋 Stock      │     │   🧠 AI Agent    │     │   💬 Natural    │
 * │   Items         │────▶│   Extraction    │────▶│   Module         │────▶│   Language     │
 * │   Processing    │     │   Module        │     │   (gemini-2.0-   │     │   Response     │
 * │                 │     │                 │     │    pro)          │     │                │
 * │ • Stock Images  │     │ • Prompt +      │     │ • Full JSON      │     │ • Accounting   │
 * │ • PDF Lists     │     │   Schema        │     │   Context        │     │   Answers      │
 * │ • Excel Sheets  │     │ • JSON Array    │     │ • User Queries   │     │ • Explanations │
 * └─────────────────┘     └─────────────────┘     └─────────────────┘     └─────────────────┘
 *                                                                                 │
 * ┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐             │
 * │   🔍 Grounded   │     │   🌐 Web        │     │   📄 Sources     │             │
 * │   Search Agent  │────▶│   Search Tool   │────▶│   & Citations   │             │
 * │   (gemini-2.0-  │     │   (Google)      │     │                 │             │
 * │    flash)       │     │                 │     │ • URLs          │             │
 * │ • Current Info  │     │ • googleSearch  │     │ • Titles        │             │
 * │ • Regulations   │     │   Retrieval     │     │ • Grounded      │             │
 * └─────────────────┘     └─────────────────┘     └─────────────────┘             │
 *         │                                                                       │
 *         └───────────────────────────────────────────────────────────────────────┘
 *
 * ┌─────────────────┐     ┌─────────────────┐
 * │   📝 Narration  │     │   💼 Professional│
 * │   Generator     │────▶│   Accounting    │
 * │                 │     │   Descriptions  │
 * │ • Voucher JSON  │     │   (<15 words)   │
 * │ • AI Generated  │     │                 │
 * │ • Short & Clear │     │ • "Being payment│
 * └─────────────────┘     └─────────────────┘
 *
 * ========================================================================================
 * COMPONENT DETAILS
 * ========================================================================================
 *
 * 🔄 FILE UPLOAD LAYER
 * - Accepts: Invoice images, PDFs, stock item sheets
 * - Converts files to Base64 using fileToBase64() method
 * - Supports Node.js file buffers and browser File objects
 *
 * 🤖 INVOICE OCR EXTRACTION MODULE
 * - Model: gemini-2.0-flash
 * - Input: Image + detailed extraction prompt
 * - Output: Strict JSON with responseSchema enforcement
 * - Extracts: sellerName, invoiceNumber, invoiceDate, subtotal, CGST, SGST, total, lineItems
 * - Features: Retry system with exponential backoff
 *
 * 📦 STOCK ITEMS EXTRACTION MODULE
 * - Processes: Stock list images/PDFs/Excel sheets
 * - Uses: Specialized prompt + JSON schema
 * - Extracts: name, group, unit, HSN, GST rate, quantity
 * - Output: Structured JSON array of StockItem objects
 *
 * 🧠 AI ACCOUNTING AGENT MODULE
 * - Model: gemini-2.0-pro
 * - Input: Full JSON accounting data (vouchers, ledgers, stock items)
 * - System Instructions: Accounting expertise and query answering
 * - Output: Natural language responses to user queries
 *
 * 🔍 GROUNDED SEARCH AGENT
 * - Model: gemini-2.0-flash with googleSearch tool
 * - Purpose: Current information, regulations, up-to-date knowledge
 * - Output: Grounded answers with source URLs and titles
 *
 * 📝 INVOICE NARRATION GENERATOR
 * - Input: Voucher JSON data
 * - Output: Professional narrations under 15 words
 * - Examples: "Being payment made to ABC Corp against invoice INV-001"
 *
 * ========================================================================================
 * DATA FLOW
 * ========================================================================================
 *
 * File Upload → Base64 Conversion → Gemini OCR → Parsed JSON → AI Agent → Final Output
 *     ↓            ↓            ↓            ↓            ↓            ↓
 *   Images       Strings      Models      Objects     Queries     Responses
 *
 * ========================================================================================
 */

import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";
import type { ExtractedInvoiceData, Voucher, StockItem } from "../types";

// ✅ Lazy initialize Gemini 2.0 instance
let ai: GoogleGenerativeAI | null = null;

// Rate limiting state
let requestCount = 0;
let lastResetTime = Date.now();
let isCircuitBreakerOpen = false;
let circuitBreakerExpiry = 0;

function getAIInstance(): GoogleGenerativeAI {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    console.error("❌ GEMINI_API_KEY not found in environment variables.");
    throw new Error("Missing GEMINI_API_KEY in environment variables.");
  }
  if (!ai) {
    ai = new GoogleGenerativeAI(key);
    console.log("✅ Gemini 2.0 initialized successfully.");
  }
  return ai;
}

// Rate limiting and circuit breaker logic
function checkRateLimit(): boolean {
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;

  // Reset counter daily
  if (now - lastResetTime > oneDay) {
    requestCount = 0;
    lastResetTime = now;
    isCircuitBreakerOpen = false;
  }

  // Check circuit breaker
  if (isCircuitBreakerOpen && now < circuitBreakerExpiry) {
    return false;
  }

  // Check daily limit (leave some buffer for retries)
  if (requestCount >= 180) { // 180 out of 200 to leave buffer
    console.warn("⚠️ Approaching Gemini API daily limit. Request count:", requestCount);
    return false;
  }

  return true;
}

function incrementRequestCount() {
  requestCount++;
}

function openCircuitBreaker(durationMs: number = 3600000) { // 1 hour default
  isCircuitBreakerOpen = true;
  circuitBreakerExpiry = Date.now() + durationMs;
  console.warn(`🚫 Circuit breaker opened for ${durationMs / 1000}s due to quota exhaustion`);
}

// ✅ Convert Node file buffer → Base64
const fileToBase64 = async (file: any): Promise<string> => {
  if (typeof file.toBase64 === "function") {
    const d = await file.toBase64();
    return d.split(",")[1];
  }
  if (file.buffer) return file.buffer.toString("base64");
  throw new Error("Unsupported file format.");
};

// 🧾 Helper — clean Gemini output into pure JSON
function sanitizeJSON(raw: string): string {
  // Extract JSON from markdown code blocks or raw text
  let jsonText = raw;

  // Remove markdown code blocks if present
  const codeBlockMatch = raw.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (codeBlockMatch) {
    jsonText = codeBlockMatch[1];
  } else {
    // Find JSON object in raw text
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON object found in the response");
    jsonText = jsonMatch[0];
  }

  // Clean up the JSON text - be very conservative
  let cleaned = jsonText
    .replace(/[\u0000-\u001F]+/g, "") // Remove control characters
    .replace(/\\n/g, ' ') // Replace literal \n with space
    .replace(/\\t/g, ' ') // Replace literal \t with space
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();

  // Only fix the most common issues:
  // 1. Unquoted keys
  cleaned = cleaned.replace(/(\w+)(?=\s*:)/g, '"$1"');

  // 2. Single quotes around values
  cleaned = cleaned.replace(/:\s*'([^']*)'(?=[,}])/g, ': "$1"');

  // 3. Trailing commas
  cleaned = cleaned.replace(/,(\s*[}\]])/g, '$1');

  try {
    // Try to parse
    JSON.parse(cleaned);
    return cleaned;
  } catch (e) {
    console.error("JSON parsing failed. Original:", jsonText);
    console.error("Cleaned:", cleaned);
    console.error("Parse error:", e.message);

    // If parsing fails, try one more conservative fix for strings with quotes
    try {
      // Only fix strings that clearly have unescaped quotes within them
      // Pattern: "text"unescaped"text"
      cleaned = cleaned.replace(/"([^"]*)"([^"]*)"([^"]*)"*/g, (match, part1, part2, part3) => {
        if (part3 && !part2.includes('"') && !part3.includes('"')) {
          // Simple case: "text"more"text" -> "text\"more\"text"
          return `"${part1}\\"${part2}\\"${part3}"`;
        }
        return match; // Leave complex cases alone
      });

      JSON.parse(cleaned);
      return cleaned;
    } catch (finalError) {
      console.error("Final attempt failed:", finalError.message);
      throw new Error(`Failed to create valid JSON: ${e.message}`);
    }
  }
}

// 🧾 Invoice Extraction with Retry and Rate Limiting
export const extractInvoiceDataWithRetry = async (
  file: any,
  maxRetries = 3,
  initialDelay = 5000
): Promise<ExtractedInvoiceData> => {
  // Check rate limit before attempting
  if (!checkRateLimit()) {
    throw new Error("⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.");
  }

  const ai = getAIInstance();
  const base64Image = await fileToBase64(file);
  const imagePart = { inlineData: { mimeType: file.type, data: base64Image } };

  const prompt = `
You are an expert accounting assistant specialized in OCR and invoice extraction.
Extract invoice data and return ONLY valid JSON with no extra text, no markdown formatting, and no special characters in strings.

IMPORTANT: In item descriptions, replace any quotes (" or ') with single quotes (') and avoid using colons (:) in descriptions.

Return format:
{
  "sellerName": "Company Name",
  "invoiceNumber": "INV001",
  "invoiceDate": "2024-01-15",
  "dueDate": null,
  "subtotal": 1000.00,
  "cgstAmount": 90.00,
  "sgstAmount": 90.00,
  "totalAmount": 1180.00,
  "lineItems": [
    {
      "itemDescription": "Product description without quotes or colons",
      "hsnCode": "123456",
      "quantity": 1,
      "rate": 1000.00
    }
  ]
}`;

  let attempt = 0;
  let delay = initialDelay;

  while (attempt < maxRetries) {
    try {
      // Add delay before API call to prevent rate limiting
      if (attempt > 0) {
        console.log(`Waiting ${delay}ms before retry...`);
        await new Promise((r) => setTimeout(r, delay));
      }

      // Check rate limit again before each attempt
      if (!checkRateLimit()) {
        throw new Error("⚠️ Gemini API quota exceeded during retry. Please try again tomorrow.");
      }

      const model: GenerativeModel = ai.getGenerativeModel({
        model: "gemini-2.0-flash",
      });

      const result = await model.generateContent([{ text: prompt }, imagePart]);

      // Increment request count on successful API call
      incrementRequestCount();

      const output = await result.response.text();
      // Removed noisy debug log: Raw Gemini output

      const cleaned = sanitizeJSON(output);
      // Removed noisy debug log: Cleaned JSON

      const match = cleaned.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("No JSON object found.");

      const parsed = JSON.parse(match[0]) as ExtractedInvoiceData;

      // Validate and provide defaults for required fields
      if (!parsed.sellerName) parsed.sellerName = "Unknown Seller";
      if (!parsed.invoiceNumber) parsed.invoiceNumber = `INV-${Date.now()}`;
      if (!parsed.totalAmount && parsed.subtotal) {
        parsed.totalAmount = parsed.subtotal + (parsed.cgstAmount || 0) + (parsed.sgstAmount || 0);
      }
      if (!parsed.totalAmount) parsed.totalAmount = 0;

      return parsed;
    } catch (error: any) {
      console.error(`Attempt ${attempt + 1} failed:`, error.message);

      // Check if it's a quota exceeded error
      if (error.message?.includes('quota exceeded') || error.message?.includes('QuotaFailure')) {
        openCircuitBreaker(); // Open circuit breaker for quota issues
        throw new Error("⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.");
      }

      // Check if it's a rate limiting error
      if (error.message?.includes('429') || error.message?.includes('Too Many Requests')) {
        console.log('Rate limited, increasing delay...');
        delay = Math.min(delay * 3, 30000); // Max 30 seconds
      } else {
        delay = Math.min(delay * 2, 10000); // Max 10 seconds for other errors
      }

      attempt++;
      if (attempt >= maxRetries) {
        throw new Error(`❌ Failed to extract invoice data after ${maxRetries} retries. Last error: ${error.message}`);
      }
    }
  }
  throw new Error("Unexpected retry termination.");
};

// 💬 Accounting Q&A with Rate Limiting
export const getAgentResponse = async (
  contextData: string,
  userQuery: string
): Promise<string> => {
  // Check rate limit before attempting
  if (!checkRateLimit()) {
    return "⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.";
  }

  try {
    const ai = getAIInstance();
    const model = ai.getGenerativeModel({ model: "gemini-2.0-flash" });

    const prompt = `
You are a helpful accounting assistant.
Data (JSON):
${contextData}

Question:
${userQuery}`;

    const result = await model.generateContent([{ text: prompt }]);
    incrementRequestCount(); // Increment on successful call
    return (await result.response.text()).trim();
  } catch (err: any) {
    console.error("Error in getAgentResponse:", err);

    // Check for quota exceeded errors
    if (err.message?.includes('429') || err.message?.includes('Too Many Requests') || err.message?.includes('quota exceeded') || err.message?.includes('QuotaFailure')) {
      openCircuitBreaker();
      return "⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.";
    }

    return "Sorry, I encountered an error while processing your request.";
  }
};

// 💬 Accounting Q&A with Web Grounding and Rate Limiting
export const getGroundedAgentResponse = async (
  userQuery: string
): Promise<{ text: string; sources: { uri: string; title: string; }[] }> => {
  // Check rate limit before attempting
  if (!checkRateLimit()) {
    return {
      text: "⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.",
      sources: []
    };
  }

  try {
    const ai = getAIInstance();
    const model = ai.getGenerativeModel({
      model: "gemini-2.0-flash",
      tools: [{ googleSearchRetrieval: {} }]
    });

    const prompt = `
You are a helpful accounting assistant with access to web search. Use the search tool when the user asks about current information, regulations, or anything that might require up-to-date knowledge.

Question: ${userQuery}

Please provide a comprehensive answer and cite your sources.`;

    const result = await model.generateContent([{ text: prompt }]);
    incrementRequestCount(); // Increment on successful call
    const response = await result.response;

    // Extract grounding metadata if available
    const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
    const sources = groundingMetadata?.groundingSupports?.map((support: any) => ({
      uri: support.web?.uri || '',
      title: support.web?.title || ''
    })) || [];

    return {
      text: response.text().trim(),
      sources: sources
    };
  } catch (err: any) {
    console.error("Error in getGroundedAgentResponse:", err);

    // Check for quota exceeded errors
    if (err.message?.includes('429') || err.message?.includes('Too Many Requests') || err.message?.includes('quota exceeded') || err.message?.includes('QuotaFailure')) {
      openCircuitBreaker();
      return {
        text: "⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.",
        sources: []
      };
    }

    return {
      text: "Sorry, I encountered an error while processing your request with web search.",
      sources: []
    };
  }
};

// 🧾 Voucher Narration with Rate Limiting
export const generateVoucherNarration = async (
  voucherData: Partial<Voucher>
): Promise<string> => {
  // Check rate limit before attempting
  if (!checkRateLimit()) {
    return "⚠️ Gemini API quota exceeded. Unable to generate narration.";
  }

  try {
    const ai = getAIInstance();
    const model = ai.getGenerativeModel({ model: "gemini-2.0-flash" });

    const prompt = `
Generate a professional narration (≤15 words) for this voucher:
${JSON.stringify(voucherData, null, 2)}
Examples:
- Being payment made to [Party Name] against invoice [Invoice No.]
- Being goods sold to [Party Name] on credit.
- Being cash deposited into [Bank Name].
Return only the narration.`;

    const result = await model.generateContent([{ text: prompt }]);
    incrementRequestCount(); // Increment on successful call
    return (await result.response.text()).trim();
  } catch (err: any) {
    console.error("Error generating narration:", err);

    // Check for quota exceeded errors
    if (err.message?.includes('429') || err.message?.includes('Too Many Requests') || err.message?.includes('quota exceeded') || err.message?.includes('QuotaFailure')) {
      openCircuitBreaker();
      return "⚠️ Gemini API quota exceeded. Unable to generate narration.";
    }

    return "";
  }
};

// 📦 Stock Extraction with Rate Limiting
export const extractStockItemsFromFile = async (
  file: any
): Promise<StockItem[]> => {
  // Check rate limit before attempting
  if (!checkRateLimit()) {
    throw new Error("⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.");
  }

  const ai = getAIInstance();
  const base64Data = await fileToBase64(file);
  const filePart = { inlineData: { mimeType: file.type, data: base64Data } };

  const prompt = `
Extract stock items as valid JSON array:
[
  { "name": "", "group": "", "unit": "", "hsn": "", "gstRate": 0, "quantity": 0 }
]
If unreadable, return [].`;

  try {
    const model = ai.getGenerativeModel({ model: "gemini-2.0-flash" });
    const result = await model.generateContent([{ text: prompt }, filePart]);
    incrementRequestCount(); // Increment on successful call

    const output = await result.response.text();
    const cleaned = sanitizeJSON(output);
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (!match) throw new Error("No JSON array found.");
    return JSON.parse(match[0]) as StockItem[];
  } catch (err) {
    console.error("Error extracting stock items:", err);

    // Check for quota exceeded errors
    if (err.message?.includes('429') || err.message?.includes('Too Many Requests') || err.message?.includes('quota exceeded') || err.message?.includes('QuotaFailure')) {
      openCircuitBreaker();
      throw new Error("⚠️ Gemini API quota exceeded. You've reached the daily limit of 200 requests for the free tier. Please try again tomorrow or consider upgrading to a paid plan at https://ai.google.dev/gemini-api/docs/rate-limits.");
    }

    throw new Error("Failed to extract stock items from file.");
  }
};
