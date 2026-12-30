/* Supabase Auth + sincronização por usuário.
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
  const nameWrap = document.getElementById('authNameWrap');
  const passwordWrap = document.getElementById('authPasswordWrap');
  const toggle = document.getElementById('authToggle');
  const forgot = document.getElementById('authForgot');
  let mode = 'login';
  let client = null;
  let syncTimer = null;
  let activeUser = null;
  let syncing = false;

  function say(text, success = false) {
    message.textContent = text;
    message.classList.toggle('success', success);
  }
  function setMode(next) {
    mode = next;
    const register = mode === 'register';
    const reset = mode === 'reset';
    title.textContent = register ? 'Crie sua conta' : reset ? 'Nova senha' : 'Acesse sua conta';
    subtitle.textContent = register ? 'Cadastre-se para ter seu espaço privado de gestão docente.' : reset ? 'Defina uma nova senha para sua conta.' : 'Entre para organizar suas turmas, aulas e avaliações.';
    nameWrap.classList.toggle('auth-hidden', !register);
    document.getElementById('authName').required = register;
    passwordWrap.classList.remove('auth-hidden');
    document.getElementById('authPassword').required = true;
    submit.textContent = register ? 'Criar conta' : reset ? 'Salvar nova senha' : 'Entrar';
    toggle.textContent = register ? 'Já tenho uma conta — entrar' : 'Criar uma conta de professor';
    toggle.classList.toggle('auth-hidden', reset);
    forgot.classList.toggle('auth-hidden', register || reset);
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
    // Migração assistida: preserva dados antigos deste navegador no primeiro acesso.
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
      toggle.classList.add('auth-hidden');
      forgot.classList.add('auth-hidden');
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
      if (event === 'PASSWORD_RECOVERY') { activeUser = null; screen.classList.remove('auth-hidden'); setMode('reset'); say('Informe sua nova senha.', true); }
      if (event === 'SIGNED_IN' && sessionNow?.user && !activeUser) enter(sessionNow.user);
    });
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!client) return;
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    submit.disabled = true;
    say(mode === 'register' ? 'Criando sua conta…' : 'Validando acesso…', true);
    try {
      if (mode === 'reset') {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        say('Senha atualizada. Entre novamente com a nova senha.', true);
        await client.auth.signOut();
        setMode('login');
      } else if (mode === 'register') {
        const fullName = document.getElementById('authName').value.trim();
        const { data, error } = await client.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
        if (error) throw error;
        if (data.session) await enter(data.user);
        else say('Cadastro iniciado. Verifique seu e-mail para confirmar a conta e depois entre.', true);
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await enter(data.user);
      }
    } catch (error) { showError(error); }
    finally { submit.disabled = false; }
  });
  toggle.addEventListener('click', () => setMode(mode === 'login' ? 'register' : 'login'));
  forgot.addEventListener('click', async () => {
    if (!client) return;
    const email = document.getElementById('authEmail').value.trim();
    if (!email) { say('Informe seu e-mail para receber o link de recuperação.'); return; }
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) showError(error);
    else say('Se o endereço estiver cadastrado, você receberá um link de recuperação.', true);
  });
  setMode('login');
  init();
})();
