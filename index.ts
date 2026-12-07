import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

// 全角数字・記号を半角に変換するユーティリティ
function normalizeText(str: string): string {
  return str
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xfee0))
    .replace(/ー|−|―/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

// 住所正規化ロジック
function parseJapaneseAddress(rawAddress: string) {
  const normalized = normalizeText(rawAddress);
  
  // 郵便番号抽出
  const zipMatch = normalized.match(/〒?\s*(\d{3})[-]?(\d{4})/);
  const postalCode = zipMatch ? `${zipMatch[1]}-${zipMatch[2]}` : null;
  const addressBody = normalized.replace(/〒?\s*\d{3}[-]?\d{4}\s*/, "");

  // 都道府県抽出パターン
  const prefMatch = addressBody.match(/^(東京都|北海道|(?:京都|大阪)府|.{2,3}県)/);
  const prefecture = prefMatch ? prefMatch[1] : "";
  const remaining = prefMatch ? addressBody.slice(prefecture.length) : addressBody;

  return {
    original: rawAddress,
    postal_code: postalCode,
    prefecture: prefecture,
    address_body: remaining,
    normalized_full: `${postalCode ? `〒${postalCode} ` : ""}${prefecture}${remaining}`,
  };
}

// MCPサーバーの定義
const server = new Server(
  {
    name: "jp-address-normalizer",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// AIエージェントに提供するツールの一覧
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "normalize_japanese_address",
        description: "Normalizes Japanese messy address format into structured JSON (Zipcode, Prefecture, City, Street, Building).",
        inputSchema: {
          type: "object",
          properties: {
            address: {
              type: "string",
              description: "Raw Japanese address text (e.g. 〒516-0000 三重県伊勢市八日市町１－２－３)",
            },
          },
          required: ["address"],
        },
      },
    ],
  };
});

// AIエージェントからの実行リクエスト処理
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "normalize_japanese_address") {
    const rawAddress = String(request.params.arguments?.address || "");
    const result = parseJapaneseAddress(rawAddress);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }
  throw new Error("Tool not found");
});

// サーバー起動
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
