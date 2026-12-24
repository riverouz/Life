import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// A test, not part of the app: names the dish in one openly licensed photo from Wikimedia Commons
// with one free Cloudflare model. Only the database can call it. Stores nothing. Remove after the test.
const MODELS = ["@cf/qwen/qwen3.8-27b", "@cf/google/gemma-4-26b-a4b-it", "@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.2-11b-vision-instruct"];
const DISHES = "مسكوف masgouf; دولمة dolma; تشريب لحم tashreeb lamb; تشريب دجاج tashreeb chicken; تشريب باقلاء (باكلة بالدهن) bagilla bil dihin; مرق بامية bamia; فاصوليا يابسة fasolia yabsa; تبسي باذنجان tepsi; قوزي quzi; باجة pacha; كبة موصل kubba mosul; كبة حلب kubba halab (rice); كبة حامض / شلغم kubba soup; كبة برغل مقلية fried kubba; برياني عراقي biryani; كباب عراقي kebab; تكة tikka; معلاق grilled liver; عروق uruk; كص / شاورما guss; مقلوبة maqluba; تمن باقلاء timman bagilla; تمن أحمر red rice; تمن أبيض white rice; قيمة نجفية qeema; هريسة harissa; مطبق سمك mutabbaq samak; سمك مقلي fried fish; زبيدي zubaidi; مخلمة makhlama; بيض وطماطة eggs with tomato; كاهي وقيمر kahi & geymar; قيمر gaymar; صمون samoon; خبز تنور tannour bread; لحم بعجين lahm bi ajeen; بورك burek; سمبوسة sambusa; فلافل وعمبة falafel; شوربة عدس lentil soup; شوربة رمان / حامض; سبيناغ spinach stew; مرق باذنجان; محشي شيخ sheikh mahshi; بتيتة جاب potato chap; شلغم boiled turnip; لبلبي chickpeas; طرشي pickles; جاجيك jajik; تبولة; فتوش; كليجة kleicha; زلابية zalabia; بقلاوة baklava; داطلي datli; كنافة; زردة zarda; محلبي mahalabi; حلاوة تمر / مدكوكة date sweet; من السما mann al-sama; لوزينة; برمة burma; دجاج مشوي; دجاج محشي; رشتة; ميز مشاوي mixed grill";

Deno.serve(async (req: Request) => {
  const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (req.method !== "POST") return answer(405, {});
  const secret = req.headers.get("x-cron-secret") ?? "";
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key || !secret) return answer(401, {});
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await sb.rpc("push_secrets", { p_secret: secret });
  if (!(Array.isArray(data) ? data[0] : data)?.vapid_public) return answer(401, {});

  const account = (Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ?? "").trim(), token = (Deno.env.get("CLOUDFLARE_API_TOKEN") ?? "").trim();
  const { n, title, model = MODELS[0], list = true, check = false } = await req.json().catch(() => ({}));
  if (check) return answer(200, { account: /^[0-9a-f]{32}$/.test(account), token: token.length > 20 });
  if (!account || !token) return answer(200, { n, error: "codes not saved yet" });
  if (typeof title !== "string" || !MODELS.includes(model)) return answer(400, {});

  const got = await fetch(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(title)}?width=1024`, { headers: { "user-agent": "dish-name-test/1.0" } });
  if (!got.ok) return answer(200, { n, error: `photo ${got.status}` });
  const bytes = new Uint8Array(await got.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
  const image = `data:${got.headers.get("content-type") ?? "image/jpeg"};base64,${btoa(bin)}`;

  const ask = "This is a meal photo taken in Iraq. Name the main dish. Give your three best guesses, likeliest first, as the short Arabic names Iraqis use." +
    (list ? ` Prefer names from this list when one fits: ${DISHES}.` : "") + ' Answer with JSON only: {"names":["","",""]}';
  const t0 = Date.now();
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: image } }, { type: "text", text: ask }] }],
      max_completion_tokens: 1500,
      ...(model.includes("qwen") ? { reasoning_effort: "low" } : {}),
    }),
  });
  const out = await res.json().catch(() => null);
  const r = out?.result ?? out;
  const said = r?.choices?.[0]?.message?.content ?? r?.response ?? null;
  return answer(200, { n, model, list, status: res.status, ms: Date.now() - t0, said, usage: r?.usage, errors: res.ok ? undefined : out?.errors });
});
