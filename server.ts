import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Enable large JSON payloads for base64 image transfers
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

const DB_FILE = path.join(process.cwd(), "db.json");

// Default high-quality realistic seed data so the user has an immediate interactive experience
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
      {
        id: "p1_1",
        name: "Banana Prata Kg",
        price: 7.90,
        quantity: 1.5,
        total: 11.85,
        category: "Frutas e Vegetais",
        isHealthy: true
      },
      {
        id: "p1_2",
        name: "Maçã Gala Importada",
        price: 11.50,
        quantity: 1,
        total: 11.50,
        category: "Frutas e Vegetais",
        isHealthy: true
      },
      {
        id: "p1_3",
        name: "Filé de Peito de Frango Sadia 1kg",
        price: 24.90,
        quantity: 1.5,
        total: 37.35,
        category: "Carnes e Peixes",
        isHealthy: true
      },
      {
        id: "p1_4",
        name: "Azeite de Oliva Extravirgem Andorinha 500ml",
        price: 39.90,
        quantity: 1,
        total: 39.90,
        category: "Outros",
        isHealthy: true
      },
      {
        id: "p1_5",
        name: "Iogurte Natural Integral Nestlé 170g",
        price: 3.50,
        quantity: 4,
        total: 14.00,
        category: "Laticínios",
        isHealthy: true
      },
      {
        id: "p1_6",
        name: "Aveia em Flocos Finos Quaker 165g",
        price: 6.80,
        quantity: 2,
        total: 13.60,
        category: "Padaria e Grãos",
        isHealthy: true
      },
      {
        id: "p1_7",
        name: "Refrigerante Coca-Cola Zero 2L",
        price: 9.90,
        quantity: 2,
        total: 19.80,
        category: "Bebidas",
        isHealthy: false,
        unhealthyReason: "Contém corantes artificiais, adoçantes sintéticos (aspartame) e não fornece valor nutricional.",
        healthyReplacement: {
          name: "Água Tônica Zero ou Água Mineral com Gás e Limão",
          priceEstimate: 4.50,
          nutritionBenefit: "Hidratação pura sem aditivos químicos industriais, rica em vitamina C se adicionar limão natural."
        }
      },
      {
        id: "p1_8",
        name: "Batata Doce Rosada Kg",
        price: 5.40,
        quantity: 2,
        total: 10.80,
        category: "Frutas e Vegetais",
        isHealthy: true
      }
    ]
  },
  {
    id: "seed-2",
    supermarketName: "Carrefour",
    date: "2026-06-05",
    totalAmount: 215.80,
    totalDiscount: 10.00,
    healthScore: 3.8,
    healthFeedback: "Atenção: Cesta extremamente rica em alimentos ultraprocessados, sódio elevado e açúcares refinados. Praticamente não há alimentos frescos ou vegetais. Recomenda-se substituir alimentos congelados e fáceis por refeições caseiras simples.",
    items: [
      {
        id: "p2_1",
        name: "Batata Frita Congelada Mc Cain 720g",
        price: 21.90,
        quantity: 1,
        total: 21.90,
        category: "Ultraprocessados e Doces",
        isHealthy: false,
        unhealthyReason: "Pré-frita em óleos vegetais refinados de baixa qualidade e com alto índice glicêmico.",
        healthyReplacement: {
          name: "Batata Inglesa In Natura (para assar na Airfryer)",
          priceEstimate: 6.00,
          nutritionBenefit: "Batata fresca sem gordura hidrogenada industrial ou conservantes de fritura."
        }
      },
      {
        id: "p2_2",
        name: "Biscoito Recheado Passatempo Chocolate",
        price: 3.20,
        quantity: 5,
        total: 16.00,
        category: "Ultraprocessados e Doces",
        isHealthy: false,
        unhealthyReason: "Altíssimo teor de açúcares adicionados e gordura vegetal saturada/trans.",
        healthyReplacement: {
          name: "Chocolate Amargo 70%+ cacau",
          priceEstimate: 8.50,
          nutritionBenefit: "Fonte rica de polifenóis antioxidantes e quantidade muito menor de açúcar refinado."
        }
      },
      {
        id: "p2_3",
        name: "Pizza Calabresa Congelada Sadia",
        price: 18.90,
        quantity: 2,
        total: 37.80,
        category: "Ultraprocessados e Doces",
        isHealthy: false,
        unhealthyReason: "Contém nitrito de sódio na calabresa (altamente tóxico), excesso de sódio e gordura trans.",
        healthyReplacement: {
          name: "Massa de Rap10 Integral + Molho de Tomate Rápido + Queijo Muçarela + Orégano",
          priceEstimate: 14.00,
          nutritionBenefit: "Reduz o sódio em até 60%, livre de conservantes químicos pesados derivados de embutidos."
        }
      },
      {
        id: "p2_4",
        name: "Hambúrguer de Carne Carrefour 12 un",
        price: 22.50,
        quantity: 1,
        total: 22.50,
        category: "Ultraprocessados e Doces",
        isHealthy: false,
        unhealthyReason: "Contém soja transgênica, gordura bovina de descarte e altíssimo teor de sódio.",
        healthyReplacement: {
          name: "Carne Moída Patinho Fresco (para fazer hambúrguer artesanal)",
          priceEstimate: 29.00,
          nutritionBenefit: "100% carne bovina magra e fresca, sem conservantes, soja ou espessantes artificiais."
        }
      },
      {
        id: "p2_5",
        name: "Macarrão Instantâneo Nissin Miojo Galinha",
        price: 2.80,
        quantity: 6,
        total: 16.80,
        category: "Ultraprocessados e Doces",
        isHealthy: false,
        unhealthyReason: "Massa frita industrialmente e tempero artificial de sódio elevadíssimo capaz de desequilibrar a pressão arterial.",
        healthyReplacement: {
          name: "Espaguete Comum com Alho e Óleo ou Molho de Tomate Caseiro",
          priceEstimate: 4.50,
          nutritionBenefit: "Macarrão seco tradicional não passa por fritura industrial, e molho natural traz licopeno saudável."
        }
      },
      {
        id: "p2_6",
        name: "Refrigerante Coca-Cola Original 2L",
        price: 11.50,
        quantity: 2,
        total: 23.00,
        category: "Bebidas",
        isHealthy: false,
        unhealthyReason: "Altíssima concentração de açúcar refinado (cerca de 21g por copo), disparando picos de insulina.",
        healthyReplacement: {
          name: "Suco de Uva Integral ou Água Mineral com Limão Espremido",
          priceEstimate: 9.00,
          nutritionBenefit: "Suco de uva pura possui resveratrol, e água com limão ajuda a alcalinizar e desintoxicar."
        }
      },
      {
        id: "p2_7",
        name: "Pão de Forma Carrefour Tradicional",
        price: 7.90,
        quantity: 1,
        total: 7.90,
        category: "Padaria e Grãos",
        isHealthy: false,
        unhealthyReason: "Farinha branca de altíssimo índice glicêmico e conservantes para durabilidade excessiva na prateleira.",
        healthyReplacement: {
          name: "Pão de Forma Integral ou Pão Francês Tradicional de Padaria",
          priceEstimate: 8.50,
          nutritionBenefit: "O pão integral traz fibras alimentares que retardam a absorção dos carboidratos."
        }
      }
    ]
  },
  {
    id: "seed-3",
    supermarketName: "Supermercado Zona Sul",
    date: "2026-06-20",
    totalAmount: 410.20,
    totalDiscount: 35.00,
    healthScore: 7.5,
    healthFeedback: "Excelente equilíbrio! Compra com abundância de brócolis, peixe fresco, arroz integral e feijão básico. Os itens de higienização estão inclusos e o único deslize leve foi a muçarela em excesso e os biscoitos de aveia que possuem açúcar.",
    items: [
      {
        id: "p3_1",
        name: "Brócolis Orgânico un",
        price: 9.80,
        quantity: 2,
        total: 19.60,
        category: "Frutas e Vegetais",
        isHealthy: true
      },
      {
        id: "p3_2",
        name: "Filé de Salmão Fresco Kg",
        price: 89.00,
        quantity: 1.2,
        total: 106.80,
        category: "Carnes e Peixes",
        isHealthy: true
      },
      {
        id: "p3_3",
        name: "Arroz Integral Tio João 1kg",
        price: 7.50,
        quantity: 2,
        total: 15.00,
        category: "Padaria e Grãos",
        isHealthy: true
      },
      {
        id: "p3_4",
        name: "Feijão Preto Camil 1kg",
        price: 9.20,
        quantity: 2,
        total: 18.40,
        category: "Padaria e Grãos",
        isHealthy: true
      },
      {
        id: "p3_5",
        name: "Biscoito Nesfit Cacau e Cereais",
        price: 4.80,
        quantity: 3,
        total: 14.40,
        category: "Ultraprocessados e Doces",
        isHealthy: false,
        unhealthyReason: "Vendido como saudável, mas contém gordura vegetal refinada e açúcar como segundo ingrediente principal.",
        healthyReplacement: {
          name: "Cacau em Pó 100% + Aveia em Flocos + Mel para fazer cookies caseiros",
          priceEstimate: 12.00,
          nutritionBenefit: "Cacau puro estimula serotonina, e mel natural é açúcar complexado com minerais e enzimas."
        }
      },
      {
        id: "p3_6",
        name: "Chocolate Hershey's Meio Amargo 60%",
        price: 7.90,
        quantity: 2,
        total: 15.80,
        category: "Ultraprocessados e Doces",
        isHealthy: true
      },
      {
        id: "p3_7",
        name: "Queijo Muçarela Fatiado 200g",
        price: 14.50,
        quantity: 2,
        total: 29.00,
        category: "Laticínios",
        isHealthy: true
      },
      {
        id: "p3_8",
        name: "Detergente de Louças Ipê Neutro 500ml",
        price: 2.80,
        quantity: 3,
        total: 8.40,
        category: "Higiene e Limpeza",
        isHealthy: true
      },
      {
        id: "p3_9",
        name: "Esponja de Cozinha Scotch Brite 4un",
        price: 6.90,
        quantity: 1,
        total: 6.90,
        category: "Higiene e Limpeza",
        isHealthy: true
      }
    ]
  }
];

// Pre-seeded intelligent shopping list
const defaultShoppingList = [
  {
    id: "shop-1",
    name: "Frango Congelado (Peito)",
    quantity: "2 kg",
    category: "Carnes e Peixes",
    estimatedPrice: 49.80,
    reason: "Excelente fonte de proteínas com baixo custo-benefício. Substitui hambúrgueres industriais.",
    completed: false
  },
  {
    id: "shop-2",
    name: "Ovos Caipira",
    quantity: "2 cartelas de 12",
    category: "Carnes e Peixes",
    estimatedPrice: 22.00,
    reason: "Alternativa proteica extremamente econômica, nutritiva e muito durável.",
    completed: false
  },
  {
    id: "shop-3",
    name: "Cenoura in Natura",
    quantity: "1 kg",
    category: "Frutas e Vegetais",
    estimatedPrice: 6.50,
    reason: "Alimento fresco, rico em betacaroteno, ideal para sanduíches, saladas e cozidos.",
    completed: false
  },
  {
    id: "shop-4",
    name: "Espinafre un Maço",
    quantity: "1 Maço",
    category: "Frutas e Vegetais",
    estimatedPrice: 5.90,
    reason: "Substituição saudável para massas processadas de miojo, com ferro e magnésio para caldos.",
    completed: true
  }
];

// Load Database
function loadDB() {
  if (fs.existsSync(DB_FILE)) {
    try {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      return JSON.parse(data);
    } catch (e) {
      console.error("Error reading database file, resetting to defaults", e);
    }
  }
  // Initialize with seed data
  const initialData = { receipts: defaultReceipts, shoppingList: defaultShoppingList };
  fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), "utf-8");
  return initialData;
}

// Save Database
function saveDB(data: any) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
}

// Fetch DB State
app.get("/api/db", (req, res) => {
  const db = loadDB();
  res.json(db);
});

// Update DB State
app.post("/api/db", (req, res) => {
  const { receipts, shoppingList } = req.body;
  const db = loadDB();
  if (receipts) db.receipts = receipts;
  if (shoppingList) db.shoppingList = shoppingList;
  saveDB(db);
  res.json({ status: "success", data: db });
});

// Reset database route for easier debugging
app.post("/api/db/reset", (req, res) => {
  const initialData = { receipts: defaultReceipts, shoppingList: defaultShoppingList };
  saveDB(initialData);
  res.json({ status: "success", data: initialData });
});

// API endpoint to analyze a receipt using Gemini AI code
app.post("/api/analyze-receipt", async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: "Nenhuma imagem de comprovante fornecida." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is not defined in the environment variables!");
      return res.status(500).json({ 
        error: "A chave de API do Gemini (GEMINI_API_KEY) está ausente. Altere ou defina no painel de Segredos do AI Studio." 
      });
    }

    console.log("Analyzing image size: ", imageBase64.length, "mimeType:", mimeType);

    // Initialize Gemini SDK with telemetry header according to guidelines
    const ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    // Content payload setup using custom mimeType and data
    const imagePart = {
      inlineData: {
        mimeType: mimeType || "image/jpeg",
        data: imageBase64,
      },
    };

    const promptString = `Analise este comprovante fiscal de supermercado (imagem) e extraia de forma estruturada os dados em formato JSON em português do Brasil.

Seu objetivo principal é:
1. Identificar o nome do supermercado de forma precisa baseado no cabeçalho ou texto visual. Se não houver, coloque "Supermercado Desconhecido".
2. Identificar a data da compra. Se achar, formate como YYYY-MM-DD. Se de forma alguma encontrar a data no cupom, utilize a data atual que é 2026-06-23.
3. Extrair cada item comprado com nome decodificado para legibilidade humana, preço unitário, quantidade comprada e o total daquele item.
4. Categorizar cada item exclusivamente em uma destas categorias nacionais de gastos:
   - "Frutas e Vegetais" (hortifrúti fresco)
   - "Laticínios" (queijo, leite, leite fermentado, manteiga, iogurtes)
   - "Carnes e Peixes" (frescos, congelados, frango, porco, gado, peixes)
   - "Padaria e Grãos" (pães frescos, torradas, arroz, feijão, grão de bico, farinhas simples, aveia)
   - "Bebidas" (sucos, água mineral, refrigerante, cerveja, vinhos)
   - "Ultraprocessados e Doces" (salgadinhos, pizza congelada de caixinha, miojo, chocolates industriais, bolachas recheadas, balas, hambúrguer pronto industrializado)
   - "Higiene e Limpeza" (detergente, xampu, desinfetante, sabonete, amaciante)
   - "Outros" (tudo que não se encaixe nos demais)

5. Determinar se o item é SAUDÁVEL ("isHealthy": true) ou NÃO SAUDÁVEL. Considere não saudável alimentos ultraprocessados com alta densidade de sódio, açúcares refinados, corantes, gorduras hidrogenadas e embutidos industriais.
6. Para cada item NÃO SAUDÁVEL ("isHealthy": false), forneça obrigatoriamente:
   - "unhealthyReason": Explicação clara de por que faz mal ou é de baixo valor nutricional.
   - "healthyReplacement": Uma sugestão realista e viável de troca com preço estimado similar ou inferior que melhore e economize o orçamento da família. Sendo:
      - "name": Nome claro do substituto saudável.
      - "priceEstimate": Preço aproximado (número).
      - "nutritionBenefit": Benefício nutricional principal desta alteração.

7. Calcule um score geral de saúde para o carrinho da compra:
   - "healthScore": Uma nota numérica de 0.0 a 10.0 calculada ponderando o total gasto com itens saudáveis versus não saudáveis (exemplo: se a maior parte de valor ou itens for saudável, dê notas superiores a 7.5. Se houver mais de 50% de ultraprocessados, a nota deve cair abaixo de 5.0).
   - "healthFeedback": Um parágrafo de feedback detalhado em português, avaliando as compras, celebrando os itens saudáveis e sugerindo melhorias com base nos dados.

8. Calcule o total geral ("totalAmount") e descontos listados se houver ("totalDiscount").

Retorne EXCLUSIVAMENTE o objeto JSON correspondente, sem blocos de código markdown desnecessários (tipo \`\`\`json etc) se possível, ou retorne em formato JSON válido contendo:
{
  "supermarketName": string,
  "date": string, // formato "YYYY-MM-DD"
  "totalAmount": number,
  "totalDiscount": number,
  "healthScore": number, // Nota de 0 a 10
  "healthFeedback": string,
  "items": [
    {
      "name": string,
      "price": number,
      "quantity": number,
      "total": number,
      "category": string,
      "isHealthy": boolean,
      "unhealthyReason": string (opcional),
      "healthyReplacement": {
        "name": string,
        "priceEstimate": number,
        "nutritionBenefit": string
      } (opcional)
    }
  ]
}`;

    // Query Gemini 3.5 Flash model which has excellent image analysis capabilities
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [imagePart, { text: promptString }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2, // low temperature for structured analysis accuracy
      },
    });

    const textOutput = response.text || "";
    console.log("Response text length from Gemini:", textOutput.length);

    // Clean eventual tags out just in case
    let cleanedText = textOutput.trim();
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.substring(7);
    }
    if (cleanedText.endsWith("```")) {
      cleanedText = cleanedText.substring(0, cleanedText.length - 3);
    }
    cleanedText = cleanedText.trim();

    const parsedJson = JSON.parse(cleanedText);

    // Post-process values to ensure ids are present
    if (parsedJson.items && Array.isArray(parsedJson.items)) {
      parsedJson.items = parsedJson.items.map((item: any, idx: number) => ({
        id: `extracted-${Date.now()}-${idx}`,
        ...item
      }));
    }

    res.json(parsedJson);

  } catch (error: any) {
    console.error("Error analyzing receipt with Gemini API:", error);
    res.status(500).json({ 
      error: "Ocorreu um erro ao processar a imagem do cupom com a IA do Gemini.", 
      details: error.message 
    });
  }
});

// Vite & Express startup integration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Dynamically import Vite server in development
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware integrated.");
  } else {
    // Serve production build files
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving production static directory:", distPath);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express server running on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV === "production" ? "PROD" : "DEV"} mode`);
  });
}

startServer();
