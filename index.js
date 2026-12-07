import express from "express";

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// 全角英数・記号の正規化
function normalizeText(str) {
  return str
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xfee0))
    .replace(/ー|−|―/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

// 住所パース処理
function parseJapaneseAddress(rawAddress) {
  const normalized = normalizeText(rawAddress);
  
  const zipMatch = normalized.match(/〒?\s*(\d{3})[-]?(\d{4})/);
  const postalCode = zipMatch ? `${zipMatch[1]}-${zipMatch[2]}` : null;
  const addressBody = normalized.replace(/〒?\s*\d{3}[-]?\d{4}\s*/, "");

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

// Renderの稼働確認用（ブラウザでアクセスした時にLiveを確認できる画面）
app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "jp-address-normalizer",
    version: "1.0.0"
  });
});

// AIエージェントが呼び出すAPIエンドポイント
app.post("/normalize", (req, res) => {
  const rawAddress = req.body?.address || "";
  if (!rawAddress) {
    return res.status(400).json({ error: "address is required" });
  }
  const result = parseJapaneseAddress(rawAddress);
  res.json(result);
});

// サーバー起動（24時間ポートを維持）
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
