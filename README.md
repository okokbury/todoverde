# TodoVerde

Diário de cultivo pessoal (PWA): plantas, registro diário com fotos, fases do ciclo e dicas por fase.
Dados no Supabase (plano gratuito), app estático hospedado no Cloudflare Pages (plano gratuito).

## Rodar no computador

```
npm install
npm run dev
```

O arquivo `.env` aponta para o projeto Supabase `todoverde`. A chave é a publicável (pode ficar no navegador);
o acesso aos dados é protegido por RLS: cada usuário só vê as próprias linhas e fotos.

## Banco

O esquema está em `supabase/migrations/`.

## Publicar (Cloudflare Workers)

Worker `todoverde` ligado a este repositório. Build: `npm run build` · Deploy: `npx wrangler deploy` (lê o `wrangler.jsonc`).
