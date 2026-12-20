import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";

const PRIMARY_MODEL = "gemini-4-hydrogen";
const FALLBACK_MODEL = "gemini-3.1-flash-lite";

interface ParsedApiError {
  statusCode: number;
  statusText: string;
  message: string;
  retryable: boolean;
}

function parseGeminiError(error: unknown): ParsedApiError {
  const rawMessage = error instanceof Error ? error.message : String(error ?? "Unknown error");
  let statusCode = 500;
  let statusText = "";
  let message = rawMessage;

  const anyErr = error as Record<string, any> | null;
  if (anyErr && typeof anyErr.status === "number") {
    statusCode = anyErr.status;
  } else if (anyErr && typeof anyErr.code === "number") {
    statusCode = anyErr.code;
  }

  // Try extracting embedded JSON error object from SDK error message
  const jsonStart = rawMessage.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart));
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === "number") statusCode = inner.code;
      if (typeof inner.status === "string") statusText = inner.status;
      if (typeof inner.message === "string") message = inner.message;
    } catch {
      // Ignore JSON parse failures on raw error message
    }
  }

  if (rawMessage.includes("503") || statusText === "UNAVAILABLE") statusCode = 503;
  else if (rawMessage.includes("429") || statusText === "RESOURCE_EXHAUSTED") statusCode = 429;
  else if (rawMessage.includes("404") || statusText === "NOT_FOUND") statusCode = 404;
  else if (rawMessage.includes("403") || statusText === "PERMISSION_DENIED") statusCode = 403;
  else if (rawMessage.includes("400") && rawMessage.includes("API_KEY_INVALID")) statusCode = 400;

  const retryable =
    statusCode === 503 ||
    statusCode === 502 ||
    statusCode === 504 ||
    statusCode === 500 ||
    statusCode === 429 ||
    statusText === "UNAVAILABLE" ||
    /ECONNRESET|ETIMEDOUT|ENOTFOUND|fetch failed|network/i.test(rawMessage);

  return { statusCode, statusText, message, retryable };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeCategory(cat: unknown): "Value-Added" | "Incidental Waste" | "Waste" {
  const str = String(cat ?? "").trim().toLowerCase();
  if (str === "waste") return "Waste";
  if (str.includes("incidental")) return "Incidental Waste";
  return "Value-Added";
}

function normalizeProcessSteps(raw: unknown): Array<{
  startTime: string;
  endTime: string;
  description: string;
  category: "Value-Added" | "Incidental Waste" | "Waste";
  wasteType: string;
  suggestion: string;
}> {
  if (!Array.isArray(raw)) {
    throw new Error("Model response was not a JSON array of process steps.");
  }

  return raw.map((item: any) => {
    const category = normalizeCategory(item?.category);
    const rawWaste = String(item?.wasteType ?? "").trim();
    const wasteType =
      category === "Waste"
        ? rawWaste && rawWaste.toLowerCase() !== "n/a"
          ? rawWaste
          : "Motion"
        : "N/A";

    return {
      startTime: String(item?.startTime ?? "00:00.0").trim(),
      endTime: String(item?.endTime ?? "00:00.0").trim(),
      description: String(item?.description ?? "Process step").trim(),
      category,
      wasteType,
      suggestion: String(item?.suggestion ?? "").trim() || "No immediate action required.",
    };
  });
}

async function generateAnalysisWithRetry(
  aiClient: GoogleGenAI,
  parts: any[],
  responseSchema: any
) {
  const modelsToTry = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
    const model = modelsToTry[mIdx];
    const maxAttempts = mIdx === 0 ? 3 : 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await aiClient.models.generateContent({
          model,
          contents: { parts },
          config: {
            responseMimeType: "application/json",
            responseSchema,
          },
        });
      } catch (err) {
        lastError = err;
        const parsed = parseGeminiError(err);
        console.warn(
          `Gemini call failed (model=${model}, attempt=${attempt}/${maxAttempts}, status=${parsed.statusCode}): ${parsed.message}`
        );

        // Non-retryable client/auth errors should surface immediately
        if (!parsed.retryable && parsed.statusCode !== 404) {
          throw err;
        }

        if (attempt < maxAttempts && parsed.retryable) {
          const backoffMs = 1200 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 400);
          await sleep(backoffMs);
        }
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set high file size limit to handle larger base64 video payloads
  app.use(express.json({ limit: "200mb" }));
  app.use(express.urlencoded({ limit: "200mb", extended: true }));

  // API endpoints FIRST
  app.post("/api/analyze-video", async (req, res) => {
    try {
      const { inlineData, frames } = req.body;
      const hasValidFrames = Array.isArray(frames) && frames.length > 0;
      const hasValidInlineData = Boolean(inlineData && inlineData.data && inlineData.mimeType);

      if (!hasValidFrames && !hasValidInlineData) {
        return res.status(400).json({ error: "Missing video data (requires non-empty frames or inlineData)." });
      }

      const activeApiKey = process.env.GEMINI_API_KEY;
      if (!activeApiKey) {
        return res.status(500).json({
          error: "GEMINI_API_KEY is not configured. Please check the Settings > Secrets panel."
        });
      }

      // Always initialize with active API key in scope
      const aiClient = new GoogleGenAI({
        apiKey: activeApiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          }
        }
      });

      const prompt = `You are an expert Lean Manufacturing and Work-Study analyst. Your task is to perform a detailed process analysis of the provided video content.

We have provided the process video details (either as a direct video file, or as a chronological sequence of screenshots extracted from the video annotated with their exact timestamps).

Your goal is to break down the entire video into sequential, distinct process steps. For each step, you must:
1. Provide a precise start and end timestamp in 'MM:SS.ms' or 'HH:MM:SS.ms' style (e.g. '00:01.3' or '00:02:14.500').
2. Write a concise, clear description of the action being performed.
3. Classify the step's primary nature into one of three categories: "Value-Added", "Incidental Waste", or "Waste".
   - "Value-Added": The core assembly or processing work that physically changes or connects the components (e.g., screwing in a fitting, placing a cylinder, connecting a hose).
   - "Incidental Waste": Actions that are required by the current process but do not directly add value (e.g., picking up a part from a known location, positioning the jig).
   - "Waste": Actions that should be eliminated (e.g., searching for a part, waiting, correcting an error, excessive walking, bending down to pick a part).
4. If, and only if, the step is classified as "Waste", identify the specific Lean/TIMWOODS waste type (Transportation, Inventory, Motion, Waiting, Overproduction, Overprocessing, Defects). Otherwise, use "N/A".
5. Provide a concrete, actionable improvement suggestion, focusing primarily on eliminating "Waste" and making "Incidental Waste" steps more efficient. For "Value-Added" steps, a suggestion is optional unless clear ergonomic, safety, or quality issues are seen.

Return the analysis as a JSON array of objects.`;

      const responseSchema = {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            startTime: {
              type: Type.STRING,
              description: "Start timestamp in 'MM:SS.ms' or 'HH:MM:SS.ms' format."
            },
            endTime: {
              type: Type.STRING,
              description: "End timestamp in 'MM:SS.ms' or 'HH:MM:SS.ms' format."
            },
            description: {
              type: Type.STRING,
              description: "Concise description of the action."
            },
            category: {
              type: Type.STRING,
              description: "One of: 'Value-Added', 'Incidental Waste', 'Waste'."
            },
            wasteType: {
              type: Type.STRING,
              description: "Specific TIMWOODS waste type if category is 'Waste', otherwise 'N/A'."
            },
            suggestion: {
              type: Type.STRING,
              description: "Actionable improvement suggestion."
            }
          },
          required: ["startTime", "endTime", "description", "category", "wasteType", "suggestion"]
        }
      };

      const parts: any[] = [{ text: prompt }];

      if (hasValidFrames) {
        frames.forEach((frame: { data: string; mimeType: string; timestamp: number }) => {
          parts.push({ text: `--- VIDEO FRAME AT ${Number(frame.timestamp || 0).toFixed(2)} SECONDS ---` });
          parts.push({
            inlineData: {
              data: frame.data,
              mimeType: frame.mimeType
            }
          });
        });
      } else if (hasValidInlineData) {
        parts.push({
          inlineData: {
            data: inlineData.data,
            mimeType: inlineData.mimeType
          }
        });
      }

      const response = await generateAnalysisWithRetry(aiClient, parts, responseSchema);

      const jsonText = response.text ? response.text.trim() : "[]";
      let rawParsed: unknown;
      try {
        rawParsed = JSON.parse(jsonText);
      } catch {
        const cleaned = jsonText.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
        rawParsed = JSON.parse(cleaned);
      }

      const normalized = normalizeProcessSteps(rawParsed);
      res.json(normalized);

    } catch (error) {
      console.error("Error executing Gemini API call on server:", error);
      const parsed = parseGeminiError(error);

      if (parsed.statusCode === 403 || (parsed.statusCode === 400 && /API_KEY_INVALID|API key/i.test(parsed.message))) {
        return res.status(parsed.statusCode).json({
          error: "Invalid or unauthorized Gemini API key. Please check your API key in the Settings > Secrets panel."
        });
      }
      if (parsed.statusCode === 429) {
        return res.status(429).json({
          error: "The AI service quota or rate limit was exceeded. Please try again shortly or verify your API billing tier in Settings > Secrets."
        });
      }
      if (parsed.statusCode === 503) {
        return res.status(503).json({
          error: "The AI service is temporarily experiencing high demand. Please try again in a few moments."
        });
      }
      if (parsed.statusCode === 404) {
        return res.status(404).json({
          error: `Requested AI model is unavailable: ${parsed.message}`
        });
      }

      res.status(500).json({ error: `The AI model failed to process the video. ${parsed.message}` });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
