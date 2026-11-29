// studio-iap-grant: Stable's iap-grant (Oct 17) for every Studio.grane game. Checks store purchases through RevenueCat
// and says what the game may give, once per transaction (table studio_purchases).
//
// POST /functions/v1/studio-iap-grant   (Authorization: Bearer <player's Supabase session>)
//   { game, platform: 'ios'|'android', product? }   after a purchase made with the RevenueCat plugin, or restore
// Answer: { grant: [{ tx, product }], owned: [product] }
//
// Per game (table studio_games): play_package, products, consumables.
// Secrets (Supabase → Edge Functions → Secrets), one RevenueCat project per game:
//   RC_SECRET_<GAME>      RevenueCat secret API key (sk_...) for that game's project, e.g. RC_SECRET_MOLTEN
// Coin packs (consumables) are consumed by the RevenueCat SDK on the phone, as in Stable's Android app.
// Switches: studio_flags store_ios / store_android must be on (studio_admins may always test).
// Sandbox/test purchases only give anything to admins.
import { createClient } from "npm:@supabase/supabase-js@2";

const RC = "https://api.revenuecat.com/v1";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return out({});
  if (req.method !== "POST") return out({ error: "POST only" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(jwt);
  const uid = who?.user?.id;
  if (!uid) return out({ error: "not signed in" }, 401);

  let b: { game?: string; platform?: string; product?: string } = {};
  try { b = await req.json(); } catch (_) { /* empty */ }
  const game = String(b.game || "");
  const { data: g } = await admin.from("studio_games").select("play_package, products, consumables").eq("game", game).maybeSingle();
  if (!g) return out({ error: "unknown game" }, 400);
  const KNOWN = new Set<string>(g.products || []), CONSUMABLE = new Set<string>(g.consumables || []);
  const platform = b.platform === "ios" ? "ios" : b.platform === "android" ? "android" : "";
  if (!platform) return out({ error: "platform" }, 400);
  const product = String(b.product || "");
  if (product && !KNOWN.has(product)) return out({ error: "unknown product" }, 400);
  const rcKey = Deno.env.get("RC_SECRET_" + game.toUpperCase().replace(/-/g, "_"));
  if (!rcKey) return out({ error: "store not set up for " + game }, 503);

  const flag = platform === "ios" ? "store_ios" : "store_android";
  const [{ data: f }, { data: a }] = await Promise.all([
    admin.from("studio_flags").select("on_at").eq("game", game).eq("key", flag).maybeSingle(),
    admin.from("studio_admins").select("user_id").eq("game", game).eq("user_id", uid).maybeSingle(),
  ]);
  const isAdmin = !!a;
  if (!(f?.on_at && new Date(f.on_at) <= new Date()) && !isAdmin) return out({ error: "store closed" }, 403);

  // what does RevenueCat say this player has bought? (lookups: secret key without X-Platform)
  const s = await fetch(RC + "/subscribers/" + encodeURIComponent(uid), { headers: { Authorization: "Bearer " + rcKey, "Content-Type": "application/json" } });
  if (!s.ok) {
    const why = (await s.text().catch(() => "")).slice(0, 500);
    console.log("store lookup failed", game, s.status, why);
    return out({ error: "store lookup failed", status: s.status, why }, 502);
  }
  const ns: Record<string, Array<{ id: string; store_transaction_id?: string; purchase_date?: string; store?: string; is_sandbox?: boolean; purchase_token?: string }>> =
    (await s.json())?.subscriber?.non_subscriptions || {};

  const txs: { tx: string; product: string; store: string; sandbox: boolean; at: string | null }[] = [];
  const owned = new Set<string>();
  for (const [key, list] of Object.entries(ns)) {
    const prod = key.split(":")[0];   // Play products with purchase options can be keyed "coins_s:buy"
    if (!KNOWN.has(prod)) continue;
    for (const t of list || []) {
      if (t.is_sandbox && !isAdmin) continue;
      txs.push({ tx: String(t.store_transaction_id || t.id), product: prod, store: String(t.store || ""), sandbox: !!t.is_sandbox, at: t.purchase_date || null });
      if (!CONSUMABLE.has(prod)) owned.add(prod);
    }
  }
  const grant: { tx: string; product: string }[] = [];
  if (txs.length) {
    const { data: had } = await admin.from("studio_purchases").select("tx_id").in("tx_id", txs.map((t) => t.tx));
    const seen = new Set((had || []).map((h: { tx_id: string }) => h.tx_id));
    for (const t of txs) {
      if (seen.has(t.tx)) continue;
      const { error } = await admin.from("studio_purchases").insert({ tx_id: t.tx, game, user_id: uid, product: t.product, store: t.store, sandbox: t.sandbox, bought_at: t.at });
      if (!error) grant.push({ tx: t.tx, product: t.product });   // a duplicate key: another call gave it already
      seen.add(t.tx);
    }
  }
  return out({ grant, owned: [...owned] });
});
