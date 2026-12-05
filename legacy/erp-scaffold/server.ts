
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // AI Services
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || "",
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  app.post("/api/gemini/advice", async (req, res) => {
    try {
      const { vehicleDetails, issueDescription } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `You are an AI Service Advisor for a world-class automotive garage. 
      Vehicle: ${vehicleDetails}
      Reported Issue: ${issueDescription}
      
      Provide:
      1. Potential diagnosis.
      2. Estimated parts required.
      3. Estimated labor time.
      4. Priority level (Low/Medium/High/Urgent).`,
      });
      
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/gemini/predict", async (req, res) => {
    try {
      const { history } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Analyze this vehicle service history and predict the next 3 required maintenance tasks:
      ${history}`,
      });
      
      res.json({ text: response.text });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/gemini/replenish-alerts", async (req, res) => {
    try {
      const { inventory, historicalJobs } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `You are an expert parts manager and predictive analytics bot for SALIS AUTO, a major automotive garage in Saudi Arabia.
Analyze the current parts inventory list and historical garage job card statistics:

CURRENT INVENTORY:
${JSON.stringify(inventory, null, 2)}

HISTORICAL WORK ORDER AND JOB CARDS (DEMAND HISTORY):
${JSON.stringify(historicalJobs, null, 2)}

Identify which specific parts are likely to experience severe seasonal demand increases and trigger low-stock status or complete run-out. Look specifically for automotive seasonal triggers:
- Summer (June-Sept) in Saudi Arabia hits up to 50°C: Causes massive spikes in synthetic lubricants/engine oil (5W30/10W40), radiators, engine cooling fans, batteries, AC cabin filters, and AC compressors.
- Winter/Autumn: Wet morning humidity or dust storms spike demands for windshield wipers, brake pads, and air intake filters.
- Heavy Duty travel: Slower city operations or highway heat causes front/rear brake pad wear, suspension tuning.

Generate highly accurate predictive replenishment recommendations based on this data. Use the exact Schema provided.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              alerts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    partSku: { type: Type.STRING },
                    partName: { type: Type.STRING },
                    predictedDemandIncreasePct: { type: Type.INTEGER },
                    estimatedRunOutDays: { type: Type.INTEGER },
                    seasonalReason: { type: Type.STRING },
                    recommendedOrderQty: { type: Type.INTEGER },
                    urgencyLevel: { type: Type.STRING }
                  },
                  required: ["partSku", "partName", "predictedDemandIncreasePct", "estimatedRunOutDays", "seasonalReason", "recommendedOrderQty", "urgencyLevel"]
                }
              },
              insights: { type: Type.STRING }
            },
            required: ["alerts", "insights"]
          }
        }
      });

      const data = JSON.parse(response.text || "{}");
      res.json(data);
    } catch (error: any) {
      console.error("Replenishment system error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // FEATURE 16: OBD-II Code Interpreter
  app.post("/api/gemini/interpret-dtc", async (req, res) => {
    try {
      const { code } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Interpret the automotive OBD-II DTC (Diagnostic Trouble Code): "${code}".
Provide the official title, potential causes, clinical explanation of how it works, severity rating (Low/Medium/High/Urgent), and a cost estimate for standard replacement parts & labor inside KSA.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              code: { type: Type.STRING },
              title: { type: Type.STRING },
              severity: { type: Type.STRING },
              explanation: { type: Type.STRING },
              causes: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              repairEstimate: { type: Type.STRING }
            },
            required: ["code", "title", "severity", "explanation", "causes", "repairEstimate"]
          }
        }
      });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("DTC Interpret Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // FEATURE 17: Predictive Vehicle Service Advisor
  app.post("/api/gemini/predictive-advisor", async (req, res) => {
    try {
      const { make, model, year, mileage } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `You are an AI Automotive Advisor. Analyze this vehicle:
Make: ${make}, Model: ${model}, Year: ${year}, Mileage: ${mileage} km.
Predict soon-to-fail components or wear-and-tear thresholds (spark plugs, filters, drive belts, flushes) typical for this vehicle and mileage range. Output a structured wear curve report with probability tags and KSA budget rates.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              vehicle: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    item: { type: Type.STRING },
                    timeframe: { type: Type.STRING },
                    probability: { type: Type.STRING },
                    cost: { type: Type.STRING }
                  },
                  required: ["item", "timeframe", "probability", "cost"]
                }
              },
              riskAlert: { type: Type.STRING }
            },
            required: ["vehicle", "recommendations", "riskAlert"]
          }
        }
      });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Predictive Advisor Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // FEATURE 18: Intelligent Estimate Narrative Summarizer
  app.post("/api/gemini/summarize-estimate", async (req, res) => {
    try {
      const { bullets } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Convert these dry mechanical vehicle repair work orders into a highly professional, polite, and reassuring executive summary suitable for a customer's final invoice invoice statement:
"${bullets}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING }
            },
            required: ["summary"]
          }
        }
      });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Summarizer Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // FEATURE 19: Supplier Invoice PDF/Text Parser
  app.post("/api/gemini/parse-supplier-invoice", async (req, res) => {
    try {
      const { text } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Parse this raw supplier invoice text or OCR dump into clean, structured accounting fields. Identify the supplier, invoice number, issue date, subtotal, VAT amount, grand total, and list each individual part SKU or name with quantities and pricing:
"${text}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              supplier: { type: Type.STRING },
              invoiceNumber: { type: Type.STRING },
              date: { type: Type.STRING },
              subtotal: { type: Type.NUMBER },
              vat: { type: Type.NUMBER },
              total: { type: Type.NUMBER },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sku: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    unitPrice: { type: Type.NUMBER },
                    lineTotal: { type: Type.NUMBER }
                  },
                  required: ["sku", "qty", "unitPrice", "lineTotal"]
                }
              }
            },
            required: ["supplier", "invoiceNumber", "date", "subtotal", "vat", "total", "items"]
          }
        }
      });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Invoice Parser Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // FEATURE 20: Workshop Troubleshooting Companion
  app.post("/api/gemini/workshop-chat", async (req, res) => {
    try {
      const { message, history } = req.body;
      const formattedHistory = history.map((h: any) => `${h.sender}: ${h.text}`).join("\n");
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `You are an AI Master Mechanic Expert troubleshooting GCC vehicle assemblies. Provide technical guidance, mechanical instructions, specific component specifications, torque settings, or wiring tips.
Previous conversation history:
${formattedHistory}

New Question:
Mechanic: ${message}
AI Master Mechanic:`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING }
            },
            required: ["reply"]
          }
        }
      });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.error("Workshop Chat Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
