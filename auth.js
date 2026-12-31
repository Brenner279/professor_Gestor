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
      say('Não foi possível carregar seus dados. Verifique a configuração e as políticas do Supabase.');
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
