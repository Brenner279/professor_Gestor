# Configuração do login — Professor Gestão Docente

## 1. Conectar o projeto Supabase
O arquivo `supabase-config.js` já contém a URL do projeto e a chave publicável.
Nunca coloque uma chave `sb_secret_` ou a antiga `service_role` no frontend.

## 2. Criar a tabela privada
No painel Supabase, abra SQL Editor, cole o conteúdo de `supabase-setup.sql` e execute.
A tabela guarda o estado do aplicativo em JSONB. As políticas RLS garantem que cada conta só leia e altere a própria linha.

## 3. Bloquear cadastros públicos
No painel do Supabase:
1. Acesse Authentication → General Configuration (Configurações gerais).
2. Na seção de cadastro de usuários, desative **Allow new users to sign up**.
3. Salve a configuração.

Com essa opção desligada, usuários novos não conseguem se cadastrar pela tela do aplicativo. Contas já existentes continuam podendo entrar. O aplicativo também não apresenta botão ou formulário de cadastro.

## 4. Criar contas para os professores
Somente o administrador do projeto deve criar contas:
1. Acesse Authentication → Users.
2. Clique em **Add user**.
3. Use a opção de criar usuário, quando disponível, para informar o e-mail e definir a senha inicial. Se o painel oferecer apenas convite, envie o convite para o e-mail do professor; ele concluirá a definição da senha pelo link recebido.
4. Compartilhe as credenciais iniciais com o professor por um canal privado.

Não compartilhe a senha do projeto Supabase nem qualquer chave administrativa. A chave publicável que está no aplicativo não concede permissão para criar usuários administrativamente.

## 5. Configurar o endereço do aplicativo
Mantenha Email habilitado em Authentication → Sign In / Providers.
Configure Site URL para:
`https://brenner279.github.io/professor_Gestor/`
Adicione a mesma URL em Redirect URLs. Como a interface não oferece redefinição de senha, o administrador deve gerenciar as credenciais pelo painel do Supabase.

## 6. Publicar e testar
Após executar o SQL e salvar as configurações de autenticação, abra:
`https://brenner279.github.io/professor_Gestor/`
Teste o login com uma conta criada pelo administrador. Confirme também que a tela não oferece cadastro público.

## Observações
- Cada professor possui autenticação própria e dados separados na nuvem.
- Cada professor só pode consultar e alterar a própria linha em `teacher_data`, conforme as políticas RLS.
- Os dados antigos do navegador são importados para a primeira conta que entrar naquele navegador, caso ainda não exista registro remoto para ela.
- O app mantém uma cópia local por usuário e sincroniza alterações com o Supabase.
- O PWA pode abrir offline depois de carregado, mas login novo, recuperação de senha e sincronização exigem internet.
- Faça um backup antes de ativar o sistema em produção.
