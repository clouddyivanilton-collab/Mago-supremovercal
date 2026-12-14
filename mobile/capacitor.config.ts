import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.magosupremo.app",
  appName: "MAGO SUPREMO",
  webDir: "www",
  server: {
    url: "https://magosupremo-yqe4hc8l.manus.space",
    cleartext: false,
    androidScheme: "https"
  }
};

export default config;
