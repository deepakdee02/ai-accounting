// Frontend Gemini Service - makes HTTP requests to backend API (Updated: Port 5003)
// Version: 2.0 - Fixed port configuration
import type { ExtractedInvoiceData } from '../types';

// 🧾 Invoice Extraction with Retry
export const extractInvoiceDataWithRetry = async (
  file: File,
  maxRetries = 3,
  initialDelay = 5000
): Promise<ExtractedInvoiceData> => {
  const formData = new FormData();
  formData.append('file', file);

  let attempt = 0;
  let delay = initialDelay;

  while (attempt < maxRetries) {
    try {
      // Add delay before API call to prevent overwhelming the server
      if (attempt > 0) {
        console.log(`Frontend: Waiting ${delay}ms before retry...`);
        await new Promise((r) => setTimeout(r, delay));
      }

      console.log(`Frontend: Attempting invoice extraction (attempt ${attempt + 1})...`);

      const response = await fetch('http://localhost:5003/api/invoice-extract', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Frontend: HTTP error ${response.status}:`, errorText);

        if (response.status === 429) {
          throw new Error('AI service is temporarily overloaded. Please try again in a few minutes.');
        } else if (response.status === 500) {
          throw new Error('Server error occurred. Please check the backend logs.');
        } else {
          throw new Error(`Server error: ${response.status} - ${errorText}`);
        }
      }

      const data = await response.json();
      return data as ExtractedInvoiceData;
    } catch (error: any) {
      console.error(`Frontend: Attempt ${attempt + 1} failed:`, error.message);
      attempt++;

      if (attempt >= maxRetries) {
        throw new Error(`❌ Failed to extract invoice data after ${maxRetries} attempts. ${error.message}`);
      }

      // Increase delay for rate limiting
      if (error.message?.includes('429') || error.message?.includes('overloaded')) {
        delay = Math.min(delay * 3, 30000); // Max 30 seconds
      } else {
        delay = Math.min(delay * 2, 10000); // Max 10 seconds for other errors
      }
    }
  }
  throw new Error('Unexpected retry termination.');
};

// 💬 Accounting Q&A
export const getAgentResponse = async (
  contextData: string,
  userQuery: string
): Promise<string> => {
  try {
    const response = await fetch('http://localhost:5003/api/agent-response', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contextData,
        userQuery,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Agent response error ${response.status}:`, errorText);
      return "Sorry, I encountered an error while processing your request.";
    }

    const data = await response.json();
    return data.response || "I couldn't generate a response at this time.";
  } catch (err: any) {
    console.error("Error in getAgentResponse:", err);
    return "Sorry, I encountered an error while processing your request.";
  }
};

// 💬 Accounting Q&A with Web Grounding
export const getGroundedAgentResponse = async (
  userQuery: string
): Promise<{ text: string; sources: { uri: string; title: string; }[] }> => {
  try {
    const response = await fetch('http://localhost:5003/api/agent-response-grounded', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userQuery,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Grounded agent response error ${response.status}:`, errorText);
      return {
        text: "Sorry, I encountered an error while processing your request with web search.",
        sources: []
      };
    }

    const data = await response.json();
    return {
      text: data.text || "I couldn't generate a response at this time.",
      sources: data.sources || []
    };
  } catch (err: any) {
    console.error("Error in getGroundedAgentResponse:", err);
    return {
      text: "Sorry, I encountered an error while processing your request with web search.",
      sources: []
    };
  }
};
