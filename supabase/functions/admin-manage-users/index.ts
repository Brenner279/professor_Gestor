import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") ?? "";
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function response(status: number, body: Record<string, unknown>, origin: string) {
  const headers: Record<string, string> = { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" };
  if (origin && origin === allowedOrigin) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}

function key(primary: string, legacy: string): string {
  const raw = Deno.env.get(primary);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.default === "string") return parsed.default;
    } catch { return raw; }
  }
  return Deno.env.get(legacy) ?? "";
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  if (request.method === "OPTIONS") {
    if (!allowedOrigin || origin !== allowedOrigin) return new Response("Origin not allowed", { status: 403 });
    return new Response("ok", { status: 200, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
  }
  if (request.method !== "POST") return response(405, { error: "Método não permitido." }, origin);
  if (!allowedOrigin || origin !== allowedOrigin) return response(403, { error: "Origem não autorizada." }, origin);

  const adminId = Deno.env.get("ADMIN_USER_ID") ?? "";
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const publicKey = key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const secretKey = key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!adminId || !url || !publicKey || !secretKey) {
    return response(500, { error: "Configuração administrativa incompleta no servidor." }, origin);
  }

  const token = (request.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return response(401, { error: "Faça login novamente." }, origin);

  const authClient = createClient(url, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await authClient.auth.getUser(token);
  if (authError || !auth.user) return response(401, { error: "Sessão inválida ou expirada." }, origin);
  if (auth.user.id !== adminId) return response(403, { error: "Somente o administrador pode gerenciar contas." }, origin);

  let input: { action?: string; userId?: string; email?: string; password?: string; fullName?: string };
  try { input = await request.json(); } catch { return response(400, { error: "Solicitação inválida." }, origin); }

  const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

  if (input.action === "list") {
    const users: Array<Record<string, unknown>> = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
      if (error) return response(500, { error: "Não foi possível listar as contas." }, origin);
      for (const user of data.users) {
        users.push({
          id: user.id,
          email: user.email ?? "",
          fullName: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "",
          createdAt: user.created_at,
          lastSignInAt: user.last_sign_in_at ?? null,
          emailConfirmed: Boolean(user.email_confirmed_at),
          isAdmin: user.id === adminId,
        });
      }
      if (data.users.length < 100) break;
    }
    return response(200, { users }, origin);
  }

  const userId = typeof input.userId === "string" ? input.userId : "";
  if (!userId) return response(400, { error: "Conta não identificada." }, origin);
  if (userId === adminId) return response(403, { error: "A conta administradora não pode ser alterada ou excluída por este painel." }, origin);

  if (input.action === "update") {
    const updates: { email?: string; password?: string; user_metadata?: Record<string, string>; email_confirm?: boolean } = {};
    if (typeof input.email === "string" && input.email.trim()) {
      const email = input.email.trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response(400, { error: "Informe um e-mail válido." }, origin);
      updates.email = email;
      updates.email_confirm = true;
    }
    if (typeof input.password === "string" && input.password.length) {
      if (input.password.length < 8 || input.password.length > 128) return response(400, { error: "A senha deve ter entre 8 e 128 caracteres." }, origin);
      updates.password = input.password;
    }
    if (typeof input.fullName === "string") {
      const name = input.fullName.trim();
      if (name.length > 100) return response(400, { error: "O nome deve ter até 100 caracteres." }, origin);
      updates.user_metadata = { full_name: name };
    }
    if (!Object.keys(updates).length) return response(400, { error: "Nenhuma alteração informada." }, origin);
    const { data, error } = await admin.auth.admin.updateUserById(userId, updates);
    if (error) return response(400, { error: "Não foi possível atualizar a conta. Verifique se o e-mail já está em uso." }, origin);
    return response(200, { message: "Conta atualizada.", user: { id: data.user.id, email: data.user.email } }, origin);
  }

  if (input.action === "delete") {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) return response(400, { error: "Não foi possível excluir a conta." }, origin);
    return response(200, { message: "Acesso excluído com sucesso." }, origin);
  }

  return response(400, { error: "Ação não reconhecida." }, origin);
});
