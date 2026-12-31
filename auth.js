/* Supabase Auth + sincronização por usuário.
 * Contas são criadas exclusivamente pelo administrador no painel Supabase.
 * Configure URL e chave pública (anon/publishable) em supabase-config.js.
 * Nunca coloque service_role ou segredo privado no navegador.
 */
(() => {
  const cfg = window.PROFESSOR_GESTOR_SUPABASE || {};
  const screen = document.getElementById('authScreen');
  const form = document.getElementById('authForm');
  const message = document.getElementById('authMessage');
  const title = document.getElementById('authTitle');
  const subtitle = document.getElementById('authSubtitle');
  const submit = document.getElementById('authSubmit');
  const passwordWrap = document.getElementById('authPasswordWrap');
  let client = null;
  let syncTimer = null;
  let activeUser = null;
  let syncing = false;
  const ADMIN_USER_ID = "544e5c9a-84e8-4931-9577-0c2833f3fe34";

  function say(text, success = false) {
    message.textContent = text;
    message.classList.toggle('success', success);
  }
  function setLoginScreen() {
    title.textContent = 'Acesse sua conta';
    subtitle.textContent = 'Entre com o e-mail e a senha fornecidos pelo administrador.';
    passwordWrap.classList.remove('auth-hidden');
    document.getElementById('authPassword').required = true;
    submit.textContent = 'Entrar';
    say('');
  }
  function showError(error) {
    const msg = error?.message || 'Não foi possível concluir a operação.';
    say(msg.includes('Invalid login credentials') ? 'E-mail ou senha incorretos.' : msg);
  }
  async function loadUserData(user) {
    const { data, error } = await client.from('teacher_data').select('data').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    if (data?.data) return data.data;
    // Migração assistida dos dados antigos deste navegador.
    try {
      const legacy = localStorage.getItem('professorGestor.v1');
      if (legacy) return JSON.parse(legacy);
    } catch {}
    return null;
  }

  function setupAdminControls(user) {
    document.getElementById("pgAdminOpen")?.remove();
    document.getElementById("pgAdminDialog")?.remove();
    // A validação de segurança também ocorre na Edge Function, no servidor.
    if (user.id !== ADMIN_USER_ID) return;

    const button = document.createElement("button");
    button.id = "pgAdminOpen";
    button.type = "button";
    button.className = "nav-link pg-admin-link";
    button.innerHTML = "<span>＋</span> Gerenciar acessos";
    document.querySelector(".sidebar-bottom")?.prepend(button);

    const dialog = document.createElement("dialog");
    dialog.id = "pgAdminDialog";
    dialog.className = "app-modal";
    dialog.innerHTML =
      '<div class="modal-head"><div><small>ADMINISTRAÇÃO</small><h2>Criar acesso de professor</h2></div><button type="button" class="close-modal" id="pgAdminClose" aria-label="Fechar">×</button></div>' +
      '<form id="pgAdminForm" class="modal-form">' +
      '<div class="modal-body"><p class="muted small">Defina os dados de acesso. A conta será criada e confirmada para que o professor possa entrar imediatamente.</p>' +
      '<div class="form-grid">' +
      '<div class="field full"><label for="pgAdminName">Nome do professor (opcional)</label><input id="pgAdminName" name="fullName" maxlength="100" autocomplete="name" placeholder="Nome completo"></div>' +
      '<div class="field full"><label for="pgAdminEmail">E-mail</label><input id="pgAdminEmail" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="professor@escola.com"></div>' +
      '<div class="field"><label for="pgAdminPassword">Senha inicial</label><input id="pgAdminPassword" name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="Mínimo de 8 caracteres"></div>' +
      '<div class="field"><label for="pgAdminConfirm">Confirmar senha</label><input id="pgAdminConfirm" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="Repita a senha"></div>' +
      '</div><p id="pgAdminMessage" class="pg-admin-message" role="status" aria-live="polite"></p></div>' +
      '<div class="modal-footer"><button type="button" class="btn" id="pgAdminCancel">Cancelar</button><button type="submit" class="btn btn-primary" id="pgAdminSubmit">Criar conta</button></div>' +
      '</form>';
    document.body.appendChild(dialog);

    const form = dialog.querySelector("#pgAdminForm");
    const message = dialog.querySelector("#pgAdminMessage");
    const submitButton = dialog.querySelector("#pgAdminSubmit");

    button.addEventListener("click", () => {
      message.textContent = "";
      message.className = "pg-admin-message";
      form.reset();
      dialog.showModal();
    });
    dialog.querySelector("#pgAdminClose").addEventListener("click", () => dialog.close());
    dialog.querySelector("#pgAdminCancel").addEventListener("click", () => dialog.close());

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const email = dialog.querySelector("#pgAdminEmail").value.trim();
      const fullName = dialog.querySelector("#pgAdminName").value.trim();
      const password = dialog.querySelector("#pgAdminPassword").value;
      const confirmation = dialog.querySelector("#pgAdminConfirm").value;

      if (password !== confirmation) {
        message.textContent = "As senhas não coincidem.";
        message.className = "pg-admin-message error";
        return;
      }
      if (user.id !== ADMIN_USER_ID) {
        message.textContent = "Esta conta não está autorizada.";
        message.className = "pg-admin-message error";
        return;
      }

      submitButton.disabled = true;
      submitButton.textContent = "Criando…";
      message.textContent = "Validando autorização e criando a conta…";
      message.className = "pg-admin-message";

      try {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError || !sessionData.session?.access_token) {
          throw new Error("Sua sessão expirou. Entre novamente.");
        }

        const endpoint = cfg.url.replace(/\/$/, "") + "/functions/v1/admin-create-user";
        const result = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + sessionData.session.access_token,
            "apikey": cfg.anonKey
          },
          body: JSON.stringify({ email, password, fullName })
        });
        const payload = await result.json().catch(() => ({}));
        if (!result.ok) throw new Error(payload.error || "Não foi possível criar a conta.");

        form.reset();
        message.textContent = "Conta criada para " + (payload.user?.email || email) + ". Compartilhe a senha inicial com o professor por um canal privado.";
        message.className = "pg-admin-message success";
      } catch (error) {
        message.textContent = error?.message || "Falha ao criar a conta.";
        message.className = "pg-admin-message error";
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Criar conta";
      }
    });
  }

  async function enter(user) {
    activeUser = user;
    window.__PG_USER_ID = user.id;
    try {
      const remote = await loadUserData(user);
      window.__PG_SYNC_STATE = state => {
        if (!activeUser || activeUser.id !== user.id) return;
        clearTimeout(syncTimer);
        syncTimer = setTimeout(async () => {
          if (syncing) return;
          syncing = true;
          const { error } = await client.from('teacher_data').upsert({
            user_id: user.id, data: state, updated_at: new Date().toISOString()
          }, { onConflict: 'user_id' });
          syncing = false;
          if (error) console.error('Falha ao sincronizar dados:', error.message);
        }, 700);
      };
      window.__PG_BOOT(user.id, remote);
      screen.classList.add('auth-hidden');
      let logout = document.getElementById('pgLogout');
      if (!logout) {
        logout = document.createElement('button');
        logout.id = 'pgLogout';
        logout.className = 'nav-link';
        logout.type = 'button';
        logout.innerHTML = '<span>⇥</span> Sair da conta';
        logout.addEventListener('click', async () => {
          if (!confirm('Deseja sair da sua conta?')) return;
          await client.auth.signOut();
          location.reload();
        });
        document.querySelector('.sidebar-bottom')?.appendChild(logout);
      }
      setupAdminControls(user);
      // Garante a criação do registro remoto inicial e sincroniza dados migrados.
      if (window.__PG_EXPORT_STATE) window.__PG_SYNC_STATE?.(window.__PG_EXPORT_STATE());
      if (remote) {
        const name = user.user_metadata?.full_name;
        if (name && (!document.getElementById('teacherLabel')?.textContent || document.getElementById('teacherLabel')?.textContent === 'Professor(a)')) {
          const input = document.getElementById('teacherLabel');
          if (input) input.textContent = name;
        }
      }
    } catch (error) {
      console.error(error);
      const detail = error?.message || 'Erro sem mensagem.';
      const code = error?.code ? ` (código: ${error.code})` : '';
      say(`Falha ao carregar os dados: ${detail}${code}`);
      screen.classList.remove('auth-hidden');
    }
  }
  async function init() {
    if (!window.supabase?.createClient || !cfg.url || !cfg.anonKey || cfg.url.includes('SEU_PROJETO') || cfg.anonKey.includes('SUA_CHAVE')) {
      title.textContent = 'Configure o Supabase';
      subtitle.textContent = 'A tela de acesso está pronta. Falta inserir a URL do projeto e a chave pública no arquivo supabase-config.js.';
      form.classList.add('auth-hidden');
      say('A configuração do Supabase ainda não foi preenchida.');
      return;
    }
    client = window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data: { session }, error } = await client.auth.getSession();
    if (error) { showError(error); return; }
    if (session?.user) await enter(session.user);
    else screen.classList.remove('auth-hidden');
    client.auth.onAuthStateChange((event, sessionNow) => {
      if (event === 'SIGNED_OUT') location.reload();
      if (event === 'SIGNED_IN' && sessionNow?.user && !activeUser) enter(sessionNow.user);
    });
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!client) return;
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    submit.disabled = true;
    say('Validando acesso…', true);
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await enter(data.user);
    } catch (error) { showError(error); }
    finally { submit.disabled = false; }
  });
  setLoginScreen();
  init();
})();
