# Configuração do login — Professor Gestão Docente

## 1. Criar projeto Supabase
1. Acesse https://supabase.com/dashboard e crie um projeto.
2. Em Project Settings → API, copie a Project URL e a chave publicável (anon/public).
3. Edite `supabase-config.js` no GitHub e substitua os dois valores de exemplo.
4. Nunca use a chave `service_role` no frontend.

## 2. Criar a tabela privada
No painel Supabase, abra SQL Editor, cole o conteúdo de `supabase-setup.sql` e execute.
A tabela guarda o estado do aplicativo em JSONB. As políticas RLS garantem que cada conta só leia e altere a própria linha.

## 3. Ativar autenticação
Em Authentication → Providers → Email, mantenha Email habilitado.
Configure Site URL para:
`https://brenner279.github.io/professor_Gestor/`
Adicione a mesma URL em Redirect URLs. Para recuperação de senha, personalize o modelo de e-mail se desejar.

## 4. Publicar e testar
Após salvar a configuração, aguarde a atualização do GitHub Pages e abra o aplicativo.
Crie uma conta de professor, confirme o e-mail (se a confirmação estiver habilitada) e entre.
Crie uma segunda conta em outro navegador/perfil para verificar o isolamento entre professores.

## Observações
- Cada professor possui autenticação própria e dados separados na nuvem.
- Os dados antigos do navegador são importados para a primeira conta que entrar naquele navegador, caso ainda não exista registro remoto para ela.
- O app mantém uma cópia local por usuário e sincroniza alterações com o Supabase.
- O PWA continua podendo abrir offline, mas login novo, recuperação de senha e sincronização exigem internet.
- Faça um backup antes de ativar o sistema em produção.
