import express from "express";
import path from "path";
import Database from "better-sqlite3";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Enable large JSON payloads for base64 image transfers
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// ─────────────────────────────────────────────
//  SQLite Database Setup
// ─────────────────────────────────────────────
const DB_PATH = path.join(process.cwd(), "nutrigasto.db");
const db = new Database(DB_PATH);

// Enable WAL mode for better concurrency
db.pragma("journal_mode = WAL");

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS receipts (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shopping_list (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// ─────────────────────────────────────────────
//  Settings Database Helpers
// ─────────────────────────────────────────────
function getSetting(key: string, defaultValue: string = ""): string {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as any;
  return row ? row.value : defaultValue;
}

function setSetting(key: string, value: string) {
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
}

function getAllSettings(): Record<string, string> {
  const rows = db.prepare("SELECT key, value FROM settings").all() as any[];
  const settings: Record<string, string> = {};
  for (const r of rows) {
    settings[r.key] = r.value;
  }
  return settings;
}

// Set default settings if not configured
function initializeSettings() {
  const defaults: Record<string, string> = {
    active_provider: process.env.LLM_PROVIDER || "gemini",
    openai_model: "gpt-4o-mini",
    gemini_model: "gemini-2.0-flash",
    anthropic_model: "claude-3-5-sonnet-20241022",
    lmstudio_url: process.env.LM_STUDIO_URL || "http://192.168.0.6:1234",
    lmstudio_model: process.env.LM_STUDIO_MODEL || "local-model"
  };

  const current = getAllSettings();
  for (const [k, v] of Object.entries(defaults)) {
    if (current[k] === undefined) {
      setSetting(k, v);
    }
  }
}
initializeSettings();

// ─────────────────────────────────────────────
//  Default Seed Data
// ─────────────────────────────────────────────
const defaultReceipts = [
  {
    id: "seed-1",
    supermarketName: "Pão de Açúcar",
    date: "2026-05-12",
    totalAmount: 342.50,
    totalDiscount: 25.00,
    healthScore: 8.5,
    healthFeedback: "Excelente compra! Cesta rica em alimentos naturais, gorduras de boa qualidade e fibras. Ótima variedade de frutas e fontes magras de proteína. O refrigerante zero foi o único ultraprocessado detectado.",
    items: [
      { id: "p1_1", name: "Banana Prata Kg", price: 7.90, quantity: 1.5, total: 11.85, category: "Frutas e Vegetais", isHealthy: true },
      { id: "p1_2", name: "Maçã Gala Importada", price: 11.50, quantity: 1, total: 11.50, category: "Frutas e Vegetais", isHealthy: true },
      { id: "p1_3", name: "Filé de Peito de Frango Sadia 1kg", price: 24.90, quantity: 1.5, total: 37.35, category: "Carnes e Peixes", isHealthy: true },
      { id: "p1_4", name: "Azeite de Oliva Extravirgem Andorinha 500ml", price: 39.90, quantity: 1, total: 39.90, category: "Outros", isHealthy: true },
      { id: "p1_5", name: "Iogurte Natural Integral Nestlé 170g", price: 3.50, quantity: 4, total: 14.00, category: "Laticínios", isHealthy: true },
      { id: "p1_6", name: "Aveia em Flocos Finos Quaker 165g", price: 6.80, quantity: 2, total: 13.60, category: "Padaria e Grãos", isHealthy: true },
      {
        id: "p1_7", name: "Refrigerante Coca-Cola Zero 2L", price: 9.90, quantity: 2, total: 19.80,
        category: "Bebidas", isHealthy: false,
        unhealthyReason: "Contém corantes artificiais, adoçantes sintéticos (aspartame) e não fornece valor nutricional.",
        healthyReplacement: { name: "Água Tônica Zero ou Água Mineral com Gás e Limão", priceEstimate: 4.50, nutritionBenefit: "Hidratação pura sem aditivos químicos industriais." }
      },
      { id: "p1_8", name: "Batata Doce Rosada Kg", price: 5.40, quantity: 2, total: 10.80, category: "Frutas e Vegetais", isHealthy: true }
    ]
  },
  {
    id: "seed-2",
    supermarketName: "Carrefour",
    date: "2026-06-05",
    totalAmount: 215.80,
    totalDiscount: 10.00,
    healthScore: 3.8,
    healthFeedback: "Atenção: Cesta extremamente rica em alimentos ultraprocessados, sódio elevado e açúcares refinados. Praticamente não há alimentos frescos ou vegetais. Recomenda-se substituir alimentos congelados por refeições caseiras simples.",
    items: [
      {
        id: "p2_1", name: "Batata Frita Congelada Mc Cain 720g", price: 21.90, quantity: 1, total: 21.90,
        category: "Ultraprocessados e Doces", isHealthy: false,
        unhealthyReason: "Pré-frita em óleos vegetais refinados de baixa qualidade e com alto índice glicêmico.",
        healthyReplacement: { name: "Batata Inglesa In Natura (para assar na Airfryer)", priceEstimate: 6.00, nutritionBenefit: "Batata fresca sem gordura hidrogenada industrial ou conservantes." }
      },
      {
        id: "p2_2", name: "Biscoito Recheado Passatempo Chocolate", price: 3.20, quantity: 5, total: 16.00,
        category: "Ultraprocessados e Doces", isHealthy: false,
        unhealthyReason: "Altíssimo teor de açúcares adicionados e gordura vegetal saturada/trans.",
        healthyReplacement: { name: "Chocolate Amargo 70%+ cacau", priceEstimate: 8.50, nutritionBenefit: "Fonte rica de polifenóis antioxidantes e muito menor açúcar refinado." }
      },
      {
        id: "p2_3", name: "Pizza Calabresa Congelada Sadia", price: 18.90, quantity: 2, total: 37.80,
        category: "Ultraprocessados e Doces", isHealthy: false,
        unhealthyReason: "Contém nitrito de sódio na calabresa, excesso de sódio e gordura trans.",
        healthyReplacement: { name: "Massa de Rap10 Integral + Molho de Tomate + Queijo Muçarela", priceEstimate: 14.00, nutritionBenefit: "Reduz o sódio em até 60%, livre de conservantes pesados." }
      },
      {
        id: "p2_4", name: "Refrigerante Coca-Cola Original 2L", price: 11.50, quantity: 2, total: 23.00,
        category: "Bebidas", isHealthy: false,
        unhealthyReason: "Altíssima concentração de açúcar refinado (cerca de 21g por copo).",
        healthyReplacement: { name: "Suco de Uva Integral ou Água Mineral com Limão Espremido", priceEstimate: 9.00, nutritionBenefit: "Suco de uva pura possui resveratrol e menos açúcar." }
      }
    ]
  }
];

const defaultShoppingList = [
  { id: "shop-1", name: "Frango Congelado (Peito)", quantity: "2 kg", category: "Carnes e Peixes", estimatedPrice: 49.80, reason: "Excelente fonte de proteínas. Substitui hambúrgueres industriais.", completed: false },
  { id: "shop-2", name: "Ovos Caipira", quantity: "2 cartelas de 12", category: "Carnes e Peixes", estimatedPrice: 22.00, reason: "Alternativa proteica econômica, nutritiva e muito durável.", completed: false },
  { id: "shop-3", name: "Cenoura in Natura", quantity: "1 kg", category: "Frutas e Vegetais", estimatedPrice: 6.50, reason: "Alimento fresco, rico em betacaroteno, ideal para saladas e cozidos.", completed: false },
  { id: "shop-4", name: "Espinafre un Maço", quantity: "1 Maço", category: "Frutas e Vegetais", estimatedPrice: 5.90, reason: "Rico em ferro e magnésio, ótimo para caldos e pratos quentes.", completed: true }
];

// Seed DB if empty
function seedIfEmpty() {
  const count = (db.prepare("SELECT COUNT(*) as c FROM receipts").get() as any).c;
  if (count === 0) {
    console.log("Seeding database with default data...");
    const insertReceipt = db.prepare("INSERT OR IGNORE INTO receipts (id, data) VALUES (?, ?)");
    for (const r of defaultReceipts) {
      insertReceipt.run(r.id, JSON.stringify(r));
    }
    const insertShop = db.prepare("INSERT OR IGNORE INTO shopping_list (id, data) VALUES (?, ?)");
    for (const s of defaultShoppingList) {
      insertShop.run(s.id, JSON.stringify(s));
    }
    console.log("Database seeded successfully.");
  }
}
seedIfEmpty();

// DB Helper Functions
function getAllReceipts(): any[] {
  const rows = db.prepare("SELECT data FROM receipts ORDER BY rowid ASC").all() as any[];
  return rows.map((r) => JSON.parse(r.data));
}

function getAllShoppingList(): any[] {
  const rows = db.prepare("SELECT data FROM shopping_list ORDER BY rowid ASC").all() as any[];
  return rows.map((r) => JSON.parse(r.data));
}

function clearAll() {
  db.prepare("DELETE FROM receipts").run();
  db.prepare("DELETE FROM shopping_list").run();
}

// ─────────────────────────────────────────────
//  API Routes — Database
// ─────────────────────────────────────────────

// Fetch DB State
app.get("/api/db", (_req, res) => {
  res.json({ receipts: getAllReceipts(), shoppingList: getAllShoppingList() });
});

// Update DB State (bulk replace)
app.post("/api/db", (req, res) => {
  const { receipts, shoppingList } = req.body;

  if (receipts && Array.isArray(receipts)) {
    db.prepare("DELETE FROM receipts").run();
    const insertReceipt = db.prepare("INSERT INTO receipts (id, data) VALUES (?, ?)");
    for (const r of receipts) {
      insertReceipt.run(r.id, JSON.stringify(r));
    }
  }

  if (shoppingList && Array.isArray(shoppingList)) {
    db.prepare("DELETE FROM shopping_list").run();
    const insertShop = db.prepare("INSERT INTO shopping_list (id, data) VALUES (?, ?)");
    for (const s of shoppingList) {
      insertShop.run(s.id, JSON.stringify(s));
    }
  }

  res.json({ status: "success", data: { receipts: getAllReceipts(), shoppingList: getAllShoppingList() } });
});

// Reset database route
app.post("/api/db/reset", (_req, res) => {
  clearAll();
  const insertReceipt = db.prepare("INSERT INTO receipts (id, data) VALUES (?, ?)");
  for (const r of defaultReceipts) {
    insertReceipt.run(r.id, JSON.stringify(r));
  }
  const insertShop = db.prepare("INSERT INTO shopping_list (id, data) VALUES (?, ?)");
  for (const s of defaultShoppingList) {
    insertShop.run(s.id, JSON.stringify(s));
  }
  res.json({ status: "success", data: { receipts: getAllReceipts(), shoppingList: getAllShoppingList() } });
});

// ─────────────────────────────────────────────
//  API Routes — Settings
// ─────────────────────────────────────────────

app.get("/api/settings", (_req, res) => {
  const all = getAllSettings();
  
  // Mask keys in response for client-side display safety
  const masked: Record<string, string> = {};
  for (const [k, v] of Object.entries(all)) {
    if (k.endsWith("_key") && v) {
      masked[k] = v.length > 8 ? `${v.substring(0, 4)}...${v.substring(v.length - 4)}` : "********";
    } else {
      masked[k] = v;
    }
  }
  
  res.json({ settings: masked });
});

app.post("/api/settings", (req, res) => {
  const updates = req.body;
  const current = getAllSettings();

  for (const [key, val] of Object.entries(updates)) {
    if (typeof val === "string") {
      // Don't overwrite if it's the masked representation "********" or "sk-..." etc.
      if ((val === "********" || val.includes("...")) && current[key]) {
        continue;
      }
      setSetting(key, val);
    }
  }

  res.json({ status: "success" });
});

app.post("/api/settings/test-lmstudio", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, error: "A URL do LM Studio é obrigatória." });
    }
    
    // Call the models list endpoint of LM Studio (OpenAI-compatible)
    const testUrl = `${url.replace(/\/$/, "")}/v1/models`;
    console.log(`Testing LM Studio connection at: ${testUrl}`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout
    
    const response = await fetch(testUrl, {
      method: "GET",
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`Servidor respondeu com código ${response.status}`);
    }
    
    const data = await response.json() as any;
    const models = data.data?.map((m: any) => m.id) || [];
    
    res.json({
      success: true,
      message: "Conexão estabelecida com sucesso!",
      models: models
    });
  } catch (error: any) {
    console.error("LM Studio test connection failed:", error);
    res.json({
      success: false,
      error: error.name === "AbortError" 
        ? "Tempo limite esgotado (5s). O servidor do LM Studio está ativo nessa máquina?"
        : `Falha ao conectar: ${error.message}`
    });
  }
});

// ─────────────────────────────────────────────
//  JSON Extraction Helper
// ─────────────────────────────────────────────
function parseJSONFromText(text: string): any {
  const trimmed = text.trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Não foi possível extrair um objeto JSON válido da resposta da IA. Resposta bruta: " + text.substring(0, 100));
  }
  
  const jsonStr = trimmed.substring(start, end + 1);
  return JSON.parse(jsonStr);
}

// ─────────────────────────────────────────────
//  LM Studio — OpenAI-compatible chat
// ─────────────────────────────────────────────
async function analyzeWithLMStudio(textContent: string): Promise<any> {
  const settings = getAllSettings();
  const lmStudioUrl = settings.lmstudio_url || process.env.LM_STUDIO_URL || "http://192.168.0.6:1234";
  const model = settings.lmstudio_model || process.env.LM_STUDIO_MODEL || "local-model";
  const endpoint = `${lmStudioUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const today = new Date().toISOString().split("T")[0];

  const systemPrompt = `Você é um nutricionista e analista de compras de supermercado. Analise os dados do cupom fiscal fornecido e retorne um JSON estruturado com avaliação de saúde dos produtos.`;

  const userPrompt = `Analise este conteúdo de cupom fiscal de supermercado e extraia de forma estruturada os dados em formato JSON em português do Brasil.

Conteúdo do cupom:
${textContent}

Retorne EXCLUSIVAMENTE o objeto JSON correspondente (sem markdown, sem blocos de código) contendo:
{
  "supermarketName": string,
  "date": string, // formato "YYYY-MM-DD". Se não encontrar, use "${today}"
  "totalAmount": number,
  "totalDiscount": number,
  "healthScore": number, // Nota de 0 a 10 baseada na proporção de itens saudáveis
  "healthFeedback": string,
  "items": [
    {
      "name": string,
      "price": number,
      "quantity": number,
      "total": number,
      "category": string, // "Frutas e Vegetais" | "Laticínios" | "Carnes e Peixes" | "Padaria e Grãos" | "Bebidas" | "Ultraprocessados e Doces" | "Higiene e Limpeza" | "Outros"
      "isHealthy": boolean,
      "unhealthyReason": string, // apenas se isHealthy=false
      "healthyReplacement": { // apenas se isHealthy=false
        "name": string,
        "priceEstimate": number,
        "nutritionBenefit": string
      }
    }
  ]
}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.2,
      max_tokens: 4096,
      stream: false
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`LM Studio retornou erro ${response.status}: ${errText}`);
  }

  const data = await response.json() as any;
  const textOutput = data.choices?.[0]?.message?.content || "";

  return parseJSONFromText(textOutput);
}

// ─────────────────────────────────────────────
//  Gemini — Vision analysis
// ─────────────────────────────────────────────
async function analyzeWithGemini(images: Array<{ imageBase64: string; mimeType: string }>): Promise<any> {
  const settings = getAllSettings();
  const apiKey = settings.gemini_key || process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "SUA_CHAVE_GEMINI_AQUI") {
    throw new Error("A chave de API do Gemini (GEMINI_API_KEY) está ausente. Configure-a no painel de Configurações do app.");
  }

  const model = settings.gemini_model || "gemini-2.0-flash";

  const ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });

  const imageParts = images.map(img => ({
    inlineData: { mimeType: img.mimeType || "image/jpeg", data: img.imageBase64 }
  }));

  const today = new Date().toISOString().split("T")[0];

  const promptString = `Analise este comprovante fiscal de supermercado (imagem) e extraia de forma estruturada os dados em formato JSON em português do Brasil. Se o cupom estiver dividido em múltiplas imagens, consolide todos os itens encontrados em uma única lista sem duplicar itens que sejam continuações de páginas.

Seu objetivo principal é:
1. Identificar o nome do supermercado com precisão. Se não houver, coloque "Supermercado Desconhecido".
2. Identificar a data da compra no formato YYYY-MM-DD. Se não encontrar, use "${today}".
3. Extrair cada item comprado com nome decodificado, preço unitário, quantidade e total.
4. Categorizar cada item em: "Frutas e Vegetais" | "Laticínios" | "Carnes e Peixes" | "Padaria e Grãos" | "Bebidas" | "Ultraprocessados e Doces" | "Higiene e Limpeza" | "Outros"
5. Determinar se o item é SAUDÁVEL (isHealthy: true) ou NÃO SAUDÁVEL.
6. Para cada item NÃO SAUDÁVEL fornece:
   - "unhealthyReason": Explicação clara de por que faz mal.
   - "healthyReplacement": { "name", "priceEstimate" (número), "nutritionBenefit" }
7. Calcule healthScore (0.0 a 10.0) e healthFeedback detalhado.
8. Calcule totalAmount e totalDiscount.

Retorne EXCLUSIVAMENTE o objeto JSON válido (sem blocos de código markdown) contendo:
{
  "supermarketName": string,
  "date": string,
  "totalAmount": number,
  "totalDiscount": number,
  "healthScore": number,
  "healthFeedback": string,
  "items": [{ "name", "price", "quantity", "total", "category", "isHealthy", "unhealthyReason"?, "healthyReplacement"? }]
}`;

  const response = await ai.models.generateContent({
    model: model,
    contents: [...imageParts, { text: promptString }],
    config: { responseMimeType: "application/json", temperature: 0.2 }
  });

  const textOutput = response.text || "";
  return parseJSONFromText(textOutput);
}

// ─────────────────────────────────────────────
//  OpenAI — Vision & Chat analysis
// ─────────────────────────────────────────────
async function analyzeWithOpenAI(
  images: Array<{ imageBase64: string; mimeType: string }> | null,
  textContent: string | null
): Promise<any> {
  const settings = getAllSettings();
  const apiKey = settings.openai_key || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("A chave de API da OpenAI não está configurada no painel de Configurações.");
  }
  
  const model = settings.openai_model || "gpt-4o-mini";
  const today = new Date().toISOString().split("T")[0];
  
  const systemPrompt = `Você é um nutricionista e analista de compras de supermercado. Analise os dados do cupom fiscal fornecido e retorne um JSON estruturado com avaliação de saúde dos produtos.`;
  
  const promptText = `Analise este cupom fiscal de supermercado e extraia de forma estruturada os dados em formato JSON em português do Brasil. Se o cupom estiver dividido em múltiplas imagens, consolide todos os itens encontrados em uma única lista sem duplicar itens.
Use a data atual ${today} se nenhuma data for identificada no cupom.
Retorne EXCLUSIVAMENTE o objeto JSON correspondente (sem markdown, sem blocos de código) no formato:
{
  "supermarketName": string,
  "date": string,
  "totalAmount": number,
  "totalDiscount": number,
  "healthScore": number,
  "healthFeedback": string,
  "items": [
    {
      "name": string,
      "price": number,
      "quantity": number,
      "total": number,
      "category": string,
      "isHealthy": boolean,
      "unhealthyReason": string,
      "healthyReplacement": {
        "name": string,
        "priceEstimate": number,
        "nutritionBenefit": string
      }
    }
  ]
}`;

  const messages: any[] = [
    { role: "system", content: systemPrompt }
  ];

  if (images && images.length > 0) {
    const content: any[] = [{ type: "text", text: promptText }];
    images.forEach(img => {
      content.push({
        type: "image_url",
        image_url: {
          url: `data:${img.mimeType || "image/jpeg"};base64,${img.imageBase64}`
        }
      });
    });
    messages.push({
      role: "user",
      content: content
    });
  } else {
    messages.push({
      role: "user",
      content: `Conteúdo textual do cupom:\n${textContent}\n\n${promptText}`
    });
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      messages: messages,
      temperature: 0.2,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI respondeu com erro: ${errText}`);
  }

  const result = await response.json() as any;
  return parseJSONFromText(result.choices?.[0]?.message?.content || "");
}

// ─────────────────────────────────────────────
//  Anthropic — Vision & Chat analysis
// ─────────────────────────────────────────────
async function analyzeWithAnthropic(
  images: Array<{ imageBase64: string; mimeType: string }> | null,
  textContent: string | null
): Promise<any> {
  const settings = getAllSettings();
  const apiKey = settings.anthropic_key || process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("A chave de API da Anthropic não está configurada no painel de Configurações.");
  }
  
  const model = settings.anthropic_model || "claude-3-5-sonnet-20241022";
  const today = new Date().toISOString().split("T")[0];
  
  const systemPrompt = `Você é um nutricionista e analista de compras de supermercado. Analise os dados do cupom fiscal fornecido e retorne um JSON estruturado com avaliação de saúde dos produtos.`;
  
  const promptText = `Analise este cupom fiscal de supermercado e extraia de forma estruturada os dados em formato JSON em português do Brasil. Se o cupom estiver dividido em múltiplas imagens, consolide todos os itens encontrados em uma única lista sem duplicar itens.
Use a data atual ${today} se nenhuma data for identificada no cupom.
Retorne EXCLUSIVAMENTE o objeto JSON correspondente (sem markdown, sem blocos de código) no formato:
{
  "supermarketName": string,
  "date": string,
  "totalAmount": number,
  "totalDiscount": number,
  "healthScore": number,
  "healthFeedback": string,
  "items": [
    {
      "name": string,
      "price": number,
      "quantity": number,
      "total": number,
      "category": string,
      "isHealthy": boolean,
      "unhealthyReason": string,
      "healthyReplacement": {
        "name": string,
        "priceEstimate": number,
        "nutritionBenefit": string
      }
    }
  ]
}`;

  const content: any[] = [];
  
  if (images && images.length > 0) {
    images.forEach(img => {
      content.push({
        type: "image",
        source: {
          type: "base64",
          media_type: img.mimeType || "image/jpeg",
          data: img.imageBase64
        }
      });
    });
    content.push({
      type: "text",
      text: promptText
    });
  } else {
    content.push({
      type: "text",
      text: `Conteúdo textual do cupom:\n${textContent}\n\n${promptText}`
    });
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: model,
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: "user", content: content }]
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Anthropic respondeu com erro: ${errText}`);
  }

  const result = await response.json() as any;
  const textOutput = result.content?.[0]?.text || "";
  return parseJSONFromText(textOutput);
}

// ─────────────────────────────────────────────
//  API Route — Analyze Receipt
// ─────────────────────────────────────────────
app.post("/api/analyze-receipt", async (req, res) => {
  try {
    const { imageBase64, mimeType, images, provider, textContent } = req.body;

    const settings = getAllSettings();
    const selectedProvider = provider || settings.active_provider || process.env.LLM_PROVIDER || "gemini";
    console.log(`Analyzing receipt with provider: ${selectedProvider}`);

    let imagesArray: Array<{ imageBase64: string; mimeType: string }> = [];
    if (images && Array.isArray(images)) {
      imagesArray = images;
    } else if (imageBase64) {
      imagesArray = [{ imageBase64, mimeType: mimeType || "image/jpeg" }];
    }

    let parsedJson: any;

    if (selectedProvider === "lmstudio") {
      if (!textContent || textContent.trim().length < 10) {
        return res.status(400).json({
          error: "Para usar o LM Studio, forneça o conteúdo textual do cupom no campo 'Texto do Cupom'."
        });
      }
      parsedJson = await analyzeWithLMStudio(textContent);

    } else if (selectedProvider === "openai") {
      parsedJson = await analyzeWithOpenAI(imagesArray.length > 0 ? imagesArray : null, textContent);

    } else if (selectedProvider === "anthropic") {
      parsedJson = await analyzeWithAnthropic(imagesArray.length > 0 ? imagesArray : null, textContent);

    } else {
      // Gemini (default)
      if (imagesArray.length === 0) {
        return res.status(400).json({ error: "Nenhuma imagem de comprovante fornecida para o Gemini." });
      }
      parsedJson = await analyzeWithGemini(imagesArray);
    }

    // Ensure all items have IDs
    if (parsedJson.items && Array.isArray(parsedJson.items)) {
      parsedJson.items = parsedJson.items.map((item: any, idx: number) => ({
        id: `extracted-${Date.now()}-${idx}`,
        ...item
      }));
    }

    res.json(parsedJson);

  } catch (error: any) {
    console.error("Error analyzing receipt:", error);
    res.status(500).json({
      error: "Ocorreu um erro ao processar o cupom com a IA.",
      details: error.message
    });
  }
});

// ─────────────────────────────────────────────
//  Spreadsheet Parsing Helper Functions
// ─────────────────────────────────────────────
function parseSpreadsheetRows(rows: any[][]): any[] {
  if (rows.length === 0) return [];

  let headerIndex = -1;
  let nameCol = -1;
  let priceCol = -1;
  let quantityCol = -1;
  let totalCol = -1;
  let categoryCol = -1;

  // Search headers in the first 5 rows
  for (let r = 0; r < Math.min(rows.length, 5); r++) {
    const row = rows[r];
    if (!row || !Array.isArray(row)) continue;

    for (let c = 0; c < row.length; c++) {
      const cell = String(row[c] || "").toLowerCase().trim();
      if (!cell) continue;

      if (nameCol === -1 && (cell.includes("produto") || cell.includes("nome") || cell.includes("descri") || cell.includes("item") || cell.includes("product") || cell.includes("name") || cell.includes("description"))) {
        nameCol = c;
      }
      if (priceCol === -1 && (cell.includes("preço") || cell.includes("preco") || cell.includes("valor") || cell.includes("price") || cell.includes("val") || cell.includes("unit"))) {
        if (!cell.includes("total")) {
          priceCol = c;
        }
      }
      if (quantityCol === -1 && (cell.includes("quant") || cell.includes("qtd") || cell.includes("quantity") || cell.includes("qty") || cell.includes("unidade") || cell.includes("und"))) {
        quantityCol = c;
      }
      if (totalCol === -1 && (cell.includes("total") || cell.includes("subtotal") || cell.includes("valor total"))) {
        totalCol = c;
      }
      if (categoryCol === -1 && (cell.includes("categor") || cell.includes("category") || cell.includes("grupo"))) {
        categoryCol = c;
      }
    }

    if (nameCol !== -1) {
      headerIndex = r;
      break;
    }
  }

  // Fallback if no headers found
  if (nameCol === -1) {
    nameCol = 0;
    priceCol = 1;
    quantityCol = 2;
    // Guess based on first row
    const testRow = rows[0];
    if (testRow && testRow.length > 0) {
      for (let c = 0; c < testRow.length; c++) {
        const val = testRow[c];
        const num = parseFloat(String(val).replace(/[^0-9.,-]/g, "").replace(",", "."));
        if (!isNaN(num)) {
          if (priceCol === -1) priceCol = c;
          else if (quantityCol === -1) quantityCol = c;
        } else {
          if (nameCol === -1) nameCol = c;
        }
      }
    }
    headerIndex = -1;
  }

  const items: any[] = [];
  const startRow = headerIndex + 1;

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    const name = String(row[nameCol] || "").trim();
    if (!name || name.toLowerCase() === "total" || name.toLowerCase() === "subtotal") continue;

    const parseNumber = (val: any, defaultVal: number): number => {
      if (val === undefined || val === null || val === "") return defaultVal;
      const cleaned = String(val)
        .replace("R$", "")
        .replace(/\s/g, "")
        .replace(/\.(?=[^.]*,\d)/g, "") // remove thousands separator dot if comma decimal exists
        .replace(",", ".");
      const num = parseFloat(cleaned);
      return isNaN(num) ? defaultVal : num;
    };

    const quantity = parseNumber(row[quantityCol], 1);
    let price = parseNumber(row[priceCol], 0);
    let total = totalCol !== -1 ? parseNumber(row[totalCol], 0) : 0;

    if (total === 0 && price !== 0) {
      total = Number((price * quantity).toFixed(2));
    } else if (price === 0 && total !== 0) {
      price = Number((total / quantity).toFixed(2));
    }

    const rawCategory = categoryCol !== -1 ? String(row[categoryCol] || "").trim() : "";
    let category = "Outros";
    const validCategories = [
      "Frutas e Vegetais", "Laticínios", "Carnes e Peixes", 
      "Padaria e Grãos", "Bebidas", "Ultraprocessados e Doces", 
      "Higiene e Limpeza", "Outros"
    ];
    
    if (rawCategory) {
      const match = validCategories.find(c => c.toLowerCase() === rawCategory.toLowerCase() || rawCategory.toLowerCase().includes(c.toLowerCase()));
      if (match) category = match;
    }

    items.push({
      name,
      price,
      quantity,
      total,
      category,
      isHealthy: true
    });
  }

  return items;
}

function parseCSVContent(text: string): any[] {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  let delimiter = ",";
  const counts = {
    ",": (firstLine.match(/,/g) || []).length,
    ";": (firstLine.match(/;/g) || []).length,
    "\t": (firstLine.match(/\t/g) || []).length
  };
  if (counts[";"] > counts[","] && counts[";"] > counts["\t"]) {
    delimiter = ";";
  } else if (counts["\t"] > counts[","] && counts["\t"] > counts[";"]) {
    delimiter = "\t";
  }

  const parseCSVLine = (line: string, delim: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === delim && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result.map(s => s.replace(/^"|"$/g, "").trim());
  };

  const rows = lines.map(line => parseCSVLine(line, delimiter));
  return parseSpreadsheetRows(rows);
}

// ─────────────────────────────────────────────
//  API Route — Import Spreadsheet
// ─────────────────────────────────────────────
app.post("/api/import-spreadsheet", async (req, res) => {
  try {
    const { fileBase64, filename } = req.body;
    if (!fileBase64) {
      return res.status(400).json({ error: "Nenhum arquivo de planilha enviado." });
    }

    const buffer = Buffer.from(fileBase64, "base64");
    let items: any[] = [];
    
    const isCsv = filename && filename.toLowerCase().endsWith(".csv");

    if (isCsv) {
      const text = buffer.toString("utf-8");
      items = parseCSVContent(text);
    } else {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(buffer, { type: "buffer" });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const jsonRows = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];
      items = parseSpreadsheetRows(jsonRows);
    }

    const totalAmount = Number(items.reduce((sum, item) => sum + item.total, 0).toFixed(2));
    const receipt = {
      id: `imported-${Date.now()}`,
      supermarketName: filename ? filename.replace(/\.[^/.]+$/, "") : "Planilha Importada",
      date: new Date().toISOString().split("T")[0],
      totalAmount,
      totalDiscount: 0,
      healthScore: 10.0,
      healthFeedback: "Itens importados de planilha. Revise as categorias e selecione quais itens devem ser evitados para atualizar o Score Nutricional.",
      items: items.map((item, idx) => ({
        id: `extracted-${Date.now()}-${idx}`,
        ...item
      }))
    };

    res.json(receipt);
  } catch (error: any) {
    console.error("Error importing spreadsheet:", error);
    res.status(500).json({
      error: "Ocorreu um erro ao importar e analisar a planilha.",
      details: error.message
    });
  }
});

// API Route — Get LLM config (for frontend initialization)
app.get("/api/config", (_req, res) => {
  const settings = getAllSettings();
  res.json({
    defaultProvider: settings.active_provider || "gemini",
    lmStudioUrl: settings.lmstudio_url || "http://192.168.0.6:1234",
    hasGeminiKey: !!(settings.gemini_key && settings.gemini_key !== "SUA_CHAVE_GEMINI_AQUI") || !!process.env.GEMINI_API_KEY,
    hasOpenaiKey: !!settings.openai_key || !!process.env.OPENAI_API_KEY,
    hasAnthropicKey: !!settings.anthropic_key || !!process.env.ANTHROPIC_API_KEY
  });
});

// ─────────────────────────────────────────────
//  Vite & Express startup integration
// ─────────────────────────────────────────────
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware integrated.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving production static directory:", distPath);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`\n✅ Nutrigasto rodando em http://localhost:${PORT}`);
    console.log(`📦 Banco de dados: ${DB_PATH}`);
  });
}

startServer();
