BACKUP MAGO SUPREMO
===================

Conteúdo deste backup:
- Código-fonte React/Vite/TypeScript do site
- client/index.html, CSS, JavaScript/TypeScript e imagens públicas
- Backend Express/tRPC e regras de autenticação
- Schema e migrações Drizzle/MySQL
- Dockerfile, package.json, pnpm-lock.yaml e configurações de build
- Documentação requirements.md e architecture.md
- Build de produção em dist/
- Wrapper Android Capacitor em mobile/
- APK MAGO-SUPREMO.apk, quando presente

Como restaurar o site:
1. Instale Node.js 22 ou superior e pnpm 10.
2. Copie os arquivos de configuração de ambiente do seu provedor para um arquivo .env.
3. Não existe .env neste backup por segurança. Configure DATABASE_URL e as demais chaves usadas pelo projeto.
4. Execute: pnpm install
5. Execute: pnpm check
6. Execute: pnpm build
7. Execute: pnpm start

O banco de dados é externo/gerenciado e não é armazenado neste ZIP. As migrações SQL estão em drizzle/.
O site publicado e o APK usam o mesmo backend e banco em nuvem; o APK incluído é uma cópia instalável do wrapper existente.

Por segurança, este backup NÃO inclui:
- .env, credenciais, chaves secretas ou tokens
- node_modules/
- .git/ e histórico interno do repositório
- arquivos temporários e caches
