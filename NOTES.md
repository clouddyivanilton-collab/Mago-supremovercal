# Notas de estado

- Contas no banco (2026-12-13): `admin` / `mago123` (admin), `mago` / `mago123` (admin, nome "Mago Supremo"), `samira` / `Samira1234` (revendedor). Script idempotente: `npx tsx scripts/criar-usuarios.ts`.
- Tipos de usuário: admin, cliente, revendedor (enum migrado em `drizzle/0002_dry_komodo.sql`).
- Endpoint público de teste: `auth.usuariosCadastrados` (sem senhas), usado pelo botão "Ver usuários criados" na tela de login.
- Login: scrypt + tabela `sessoes`, cookie `mago_session` (SameSite=None; Secure fora do localhost) e fallback `Authorization: Bearer` via sessionStorage.
- Filmes: Wikipédia pt-BR (texto plano para sinopse/título) + Cinemeta/IMDb (nota, duração, gêneros, trailer); TMDB opcional via `TMDB_API_KEY`.
- Publicação: `publishing.auto_publish=false`. O usuário pediu o link novo em 2026-12-13 00:38 → publicar via `POST publish` após o checkpoint.
