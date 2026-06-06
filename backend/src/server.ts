import express from "express";
import { env } from "./config/env";
import { authRoutes } from "./modules/auth/auth.routes";
import { errorMiddleware } from "./middlewares/error.middleware";

const app = express();

app.use(express.json());

app.get("/", (_req, res) => {
  res.send("Atlas API");
});

app.use("/api/v1/auth", authRoutes);

app.use(errorMiddleware);

app.listen(env.PORT, () => {
  console.log(`🚀 Server running on port ${env.PORT}`);
});