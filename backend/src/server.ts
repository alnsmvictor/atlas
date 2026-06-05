import express from "express";

const app = express();

app.get("/", (_req, res) => {
  res.send("Atlas API");
});

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});