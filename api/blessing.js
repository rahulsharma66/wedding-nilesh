import { MongoClient } from "mongodb";

let cached = globalThis._mongoClientPromise;

async function getClient() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!cached) {
    cached = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 }).connect();
    globalThis._mongoClientPromise = cached;
  }
  return cached;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { name, message, sentAt } = req.body || {};
  const cleanName = String(name || "").trim().slice(0, 80);
  const cleanMessage = String(message || "").trim().slice(0, 500);
  if (!cleanName || !cleanMessage) {
    return res.status(400).json({ error: "Name and message are required" });
  }

  try {
    const client = await getClient();
    const db = client.db(process.env.MONGODB_DB || "wedding");
    await db.collection(process.env.MONGODB_COLLECTION || "blessings").insertOne({
      name: cleanName,
      message: cleanMessage,
      sentAt: sentAt ? String(sentAt).slice(0, 40) : new Date().toISOString(),
      createdAt: new Date(),
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("blessing save failed", err);
    const reason = String(err && err.message || "unknown").replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, "mongodb://***");
    return res.status(500).json({ error: "Could not save blessing", reason });
  }
}
