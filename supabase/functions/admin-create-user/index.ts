import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "";
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function jsonResponse(status: number, body: Record<string, unknown>, origin: string) {
  const headers: Record<string, string> = {
    ...corsHeaders,
    "Content-Type": "application/json; charset=utf-8",
  };
  if (origin && origin === allowedOrigin) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  if (request.method === "OPTIONS") {
    if (!allowedOrigin || origin !== allowedOrigin) return new Response("Origin not allowed", { status: 403 });
    return new Response("ok", { status: 200, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
  }
  if (request.method !== "POST") return jsonResponse(405, { error: "Método não permitido." }, origin);
  if (!allowedOrigin || origin !== allowedOrigin) return jsonResponse(403, { error: "Origem não autorizada." }, origin);

  const adminUserId = Deno.env.get("ADMIN_USER_ID") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  function defaultKey(primaryName: string, legacyName: string): string {
    const raw = Deno.env.get(primaryName);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed.default === "string") return parsed.default;
      } catch {
        return raw;
      }
    }
    return Deno.env.get(legacyName) ?? "";
  }
  const anonKey = defaultKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const adminKey = defaultKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!adminUserId || !supabaseUrl || !anonKey || !adminKey) {
    console.error("Configuração incompleta da função administrativa.");
    return jsonResponse(500, { error: "A função administrativa ainda não foi configurada no servidor." }, origin);
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return jsonResponse(401, { error: "Faça login novamente para continuar." }, origin);

  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(tokenMatch[1]);
  if (authError || !authData.user) return jsonResponse(401, { error: "Sessão inválida ou expirada." }, origin);
  if (authData.user.id !== adminUserId) {
    return jsonResponse(403, { error: "Somente o administrador autorizado pode criar contas." }, origin);
  }

  let input: { email?: unknown; password?: unknown; fullName?: unknown };
  try { input = await request.json(); }
  catch { return jsonResponse(400, { error: "Dados enviados em formato inválido." }, origin); }

  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse(400, { error: "Informe um endereço de e-mail válido." }, origin);
  }
  if (password.length < 8 || password.length > 128) {
    return jsonResponse(400, { error: "A senha inicial deve ter entre 8 e 128 caracteres." }, origin);
  }
  if (fullName.length > 100) return jsonResponse(400, { error: "O nome deve ter até 100 caracteres." }, origin);

  const adminClient = createClient(supabaseUrl, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: fullName ? { full_name: fullName } : {},
  });
  if (createError) {
    console.error("Falha ao criar usuário:", createError.message);
    const lower = createError.message.toLowerCase();
    const message = lower.includes("already") || lower.includes("registered")
      ? "Este e-mail já possui uma conta."
      : "Não foi possível criar a conta. Verifique os dados e tente novamente.";
    return jsonResponse(400, { error: message }, origin);
  }
  return jsonResponse(201, {
    message: "Conta criada e confirmada com sucesso.",
    user: { id: created.user.id, email: created.user.email },
  }, origin);
});