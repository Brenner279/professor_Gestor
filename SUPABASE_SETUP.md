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
A implementação está em `supabase/functions/admin-create-user/index.ts`. Consulte o guia de implantação da função no painel/documentação do Supabase. Configure no ambiente da função o UID autorizado e a origem `https://brenner279.github.io`, depois publique a função `admin-create-user`.

A função utiliza as variáveis de ambiente padrão do projeto e mantém a credencial administrativa apenas no ambiente do servidor. Nunca copie credenciais administrativas para arquivos do site, para o GitHub ou para o navegador.


### Comandos de implantação

Na pasta raiz do projeto, com a CLI instalada, execute:

```bash
supabase login
supabase secrets set ADMIN_USER_ID=544e5c9a-84e8-4931-9577-0c2833f3fe34 ALLOWED_ORIGIN=https://brenner279.github.io --project-ref dctrtcqrbjlserdkoqnu
supabase functions deploy admin-create-user --project-ref dctrtcqrbjlserdkoqnu
```

A função lê as chaves de API padrão disponibilizadas pelo Supabase no ambiente de Edge Functions. Não é necessário copiar uma chave administrativa para o navegador ou para o repositório.

## 5. Criar contas
Entre no aplicativo com a conta administradora e abra **Gerenciar acessos**. Informe nome (opcional), e-mail, senha inicial e confirmação. A conta é criada e confirmada pelo servidor. Entregue a senha inicial ao professor por um canal privado.

## 6. Testar
Crie uma conta de teste, saia do administrador e entre com a conta recém-criada. Verifique que o professor não vê o menu **Gerenciar acessos** e que os dados continuam isolados pela política RLS.

## 7. Endereço do aplicativo
Configure Site URL e Redirect URLs para:
`https://brenner279.github.io/professor_Gestor/`

Mantenha Email habilitado em Authentication → Sign In / Providers.
