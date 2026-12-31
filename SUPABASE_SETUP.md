# Configuração do login — Professor Gestão Docente

## 1. Tabela privada
No Supabase, execute o arquivo `supabase-setup.sql` no SQL Editor. As políticas RLS isolam os dados de cada professor.

## 2. Cadastro público
Em Authentication → Sign In / Providers, mantenha **Allow new users to sign up** desativado.

## 3. Administração de contas
A conta administradora autorizada é identificada pelo UID:
`544e5c9a-84e8-4931-9577-0c2833f3fe34`

O aplicativo apresenta o menu **Gerenciar acessos** somente para essa conta. A autorização é revalidada pela Edge Function no servidor.

## 4. Publicar a Edge Function

A implementação está em [admin-create-user/index.ts](https://github.com/Brenner279/professor_Gestor/blob/main/supabase/functions/admin-create-user/index.ts). Ela valida o token de login e compara o UID do usuário com o UID administrativo antes de criar qualquer conta.

### Pelo painel Supabase (sem instalar programas)

1. Abra **Edge Functions** no menu lateral do projeto.
2. Clique em **Deploy a new function** e escolha **Via Editor**.
3. Nomeie a função como `admin-create-user`.
4. Abra o arquivo `supabase/functions/admin-create-user/index.ts` no GitHub, copie todo o conteúdo e substitua o código inicial do editor.
5. Mantenha a verificação JWT ativada. Clique em **Deploy function**.
6. Em **Edge Functions → Secrets**, adicione:
   - `ADMIN_USER_ID` = `544e5c9a-84e8-4931-9577-0c2833f3fe34`
   - `ALLOWED_ORIGIN` = `https://brenner279.github.io`

As variáveis de chaves de API são fornecidas pelo próprio Supabase no ambiente da função. Não cadastre uma chave secreta no código, no GitHub ou no navegador.

### Pelo terminal (alternativa)

Na pasta raiz do repositório, com a CLI instalada, execute:

```bash
supabase login
supabase secrets set ADMIN_USER_ID=544e5c9a-84e8-4931-9577-0c2833f3fe34 ALLOWED_ORIGIN=https://brenner279.github.io --project-ref dctrtcqrbjlserdkoqnu
supabase functions deploy admin-create-user --project-ref dctrtcqrbjlserdkoqnu
```

O arquivo `supabase/config.toml` já define o projeto e mantém a verificação JWT ativada. A função usa as chaves padrão de ambiente do Supabase, incluindo o conjunto novo de publishable/secret keys e, como alternativa, as variáveis legadas.

## 5. Criar contas
Entre no aplicativo com a conta administradora e abra **Gerenciar acessos**. Informe nome (opcional), e-mail, senha inicial e confirmação. A conta é criada e confirmada pelo servidor. Entregue a senha inicial ao professor por um canal privado.

## 6. Testar
Crie uma conta de teste, saia do administrador e entre com a conta recém-criada. Verifique que o professor não vê o menu **Gerenciar acessos** e que os dados continuam isolados pela política RLS.

## 7. Endereço do aplicativo
Configure Site URL e Redirect URLs para:
`https://brenner279.github.io/professor_Gestor/`

Mantenha Email habilitado em Authentication → Sign In / Providers.

## 8. Painel administrativo de acessos

O painel permite listar usuários, editar nome/e-mail, redefinir senha e excluir contas. A função administrativa adicional está em [admin-manage-users/index.ts](https://github.com/Brenner279/professor_Gestor/blob/main/supabase/functions/admin-manage-users/index.ts).

Publique-a pelo Supabase:
1. Abra Edge Functions → Deploy a new function → Via Editor.
2. Nome: `admin-manage-users`.
3. Copie todo o conteúdo do arquivo acima para o editor.
4. Mantenha a verificação JWT ativada e publique.
5. Não crie uma nova chave secreta. A função utiliza as variáveis de ambiente fornecidas pelo Supabase e os secrets `ADMIN_USER_ID` e `ALLOWED_ORIGIN`, já configurados para `admin-create-user`.

No aplicativo, entre com a conta administradora e abra **Gerenciar acessos**. A lista mostra e-mail, situação e último acesso. **Editar / recuperar** permite corrigir nome/e-mail e definir uma nova senha. **Excluir** remove a conta do Auth; a exclusão não pode ser desfeita. A conta administradora é protegida contra alterações e exclusão por esse painel.
