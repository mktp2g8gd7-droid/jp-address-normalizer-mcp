import express from "express";
import { normalize } from "@geolonia/normalize-japanese-addresses";

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

function normalizeText(str) {
  return str
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xfee0))
    .replace(/ー|−|―/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "jp-address-normalizer",
    version: "2.0.0"
  });
});

app.post("/normalize", async (req, res) => {
  try {
    const rawAddress = req.body?.address || "";
    if (!rawAddress) {
      return res.status(400).json({ error: "address is required" });
    }

    const cleaned = normalizeText(rawAddress);
    const zipMatch = cleaned.match(/〒?\s*(\d{3})[-]?(\d{4})/);
    const postalCode = zipMatch ? `${zipMatch[1]}-${zipMatch[2]}` : null;
    const bodyOnly = cleaned.replace(/〒?\s*\d{3}[-]?\d{4}\s*/, "");

    // 高精度住所パース実行
    const parsed = await normalize(bodyOnly);

    res.json({
      original: rawAddress,
      postal_code: postalCode,
      prefecture: parsed.pref || "",
      city: parsed.city || "",
      town: parsed.town || "",
      street_and_numbers: parsed.addr || "",
      level: parsed.level, // 解析深度（3なら町丁目まで特定完了）
      normalized_full: `${postalCode ? `〒${postalCode} ` : ""}${parsed.pref}${parsed.city}${parsed.town}${parsed.addr}`
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to normalize address", details: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});