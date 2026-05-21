const jwt = require("jsonwebtoken");
const SECRET = process.env.JWT_SECRET || "uno-erp-secret-key-change-in-production";

const auth = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "Token não fornecido" });

  const token = header.replace("Bearer ", "");
  try {
    const decoded = jwt.verify(token, SECRET);
    req.user = decoded;
    // Enriquece com o nome do usuário (para o log de auditoria)
    if (!req.user.name && req.user.id) {
      try {
        const { queryOne } = require("../db");
        const u = await queryOne("SELECT name FROM User WHERE id = ?", [req.user.id]);
        if (u) req.user.name = u.name;
      } catch {}
    }
    next();
  } catch {
    return res.status(401).json({ error: "Token inválido" });
  }
};

module.exports = { auth, SECRET };
