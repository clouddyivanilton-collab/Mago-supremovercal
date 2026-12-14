import { createApiApp } from "../server/_core/apiApp";

// A Vercel encaminha /api/* para este Express serverless.
const app = createApiApp();
export default app;
