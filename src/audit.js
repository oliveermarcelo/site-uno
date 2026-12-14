// Registro de auditoria — quem fez o quê e quando.
const { query } = require("./db");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");

/**
 * Grava uma entrada no log de auditoria.
 * @param {object} req       - request Express (usa req.user para identificar)
 * @param {string} action    - "criar" | "editar" | "excluir" | "login"
 * @param {string} entity    - "post" | "integração" | "plugin" | "usuário" | "sessão"
 * @param {string} target    - nome/título do item afetado
 */
async function audit(req, action, entity, target) {
  try {
    const u = (req && req.user) || {};
    await query(
      "INSERT INTO AuditLog (userId, userName, userEmail, action, entity, target, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [u.id || null, u.name || null, u.email || "—", action, entity, target || "—", now()]
    );
  } catch (e) {
    // Nunca derruba a operação principal por causa do log
    console.warn("⚠️  audit:", e.message.split("\n")[0]);
  }
}

module.exports = { audit };
