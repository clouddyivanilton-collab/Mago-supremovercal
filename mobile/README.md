# MAGO SUPREMO para Android

Este diretório contém um wrapper Capacitor do aplicativo web publicado. O APK abre o mesmo endereço do MAGO SUPREMO, preservando login, banco em nuvem e funções existentes.

- App ID: `com.magosupremo.app`
- URL usada pelo Android: `https://magosupremo-yqe4hc8l.manus.space`
- Capacitor: 7.4.3
- A navegação principal ocorre dentro do WebView do APK; links externos específicos podem abrir o aplicativo correspondente do sistema.
- O ícone do APK usa `client/public/assets/branding/mago-supremo.png`.
- O site está público para que qualquer aparelho alcance o login próprio e use as credenciais de revendedores salvas no banco em nuvem.
- APK de entrega: gerado em `android/app/build/outputs/apk/debug/app-debug.apk`

Para recompilar em um ambiente com Android SDK e JDK 21:

```bash
export ANDROID_HOME=/caminho/para/android-sdk
export JAVA_HOME=/caminho/para/jdk-21
pnpm install
pnpm exec cap sync android
cd android
./gradlew assembleDebug
```

O APK atual é uma versão debug assinada automaticamente para instalação direta no celular. Para publicação na Google Play, é necessário gerar uma versão release com uma chave de assinatura própria.
