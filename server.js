import dotenv from "dotenv";
dotenv.config();

import { app } from "./src/app.js";
import { connectDB } from "./src/config/db.js";
import { initAdmin } from "./src/utils/initAdmin.js";

const PORT = process.env.PORT || 6000;

async function bootstrap() {
  try {
    await connectDB();
    if (typeof initAdmin === "function") {
      await initAdmin();
    }

    if (!process.env.VERCEL) {
      app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
      });
    }
  } catch (err) {
    console.error("Server initialization failed:", err?.message || err);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
  }
}

bootstrap();

export default app;