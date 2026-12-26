
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Test route
app.get("/", (req, res) => {
    res.send("NimbusLab Backend is running!");
});

// Health check
app.get("/health", (req, res) => {
    res.json({
        status: "OK",
        message: "NimbusLab server is working"
    });
});

app.listen(PORT, () => {
    console.log(`NimbusLab backend running at http://localhost:${PORT}`);
});
