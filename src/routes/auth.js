const router = require("express").Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { auth, SECRET } = require("../middleware/auth");
const { loginLimiter } = require("../middleware/security");
const { query, queryOne } = require("../db");
const { audit } = require("../audit");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");

// POST /api/auth/login (rate-limited contra brute force)
router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await queryOne("SELECT * FROM User WHERE email = ?", [email]);
    if (!user) return res.status(401).json({ error: "Credenciais inválidas" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: "Credenciais inválidas" });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET, { expiresIn: "7d" });
    await audit({ user: { id: user.id, name: user.name, email: user.email } }, "login", "sessão", user.name);
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get("/me", auth, async (req, res) => {
  try {
    const user = await queryOne("SELECT id, name, email, role FROM User WHERE id = ?", [req.user.id]);
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users — list all users
router.get("/users", auth, async (req, res) => {
  try {
    const users = await query("SELECT id, name, email, role, createdAt FROM User ORDER BY createdAt ASC");
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users — create user
router.post("/users", auth, async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "Nome, e-mail e senha são obrigatórios" });
    const exists = await queryOne("SELECT id FROM User WHERE email = ?", [email]);
    if (exists) return res.status(409).json({ error: "E-mail já cadastrado" });
    const hash = await bcrypt.hash(password, 10);
    const ts = now();
    const result = await query(
      "INSERT INTO User (name, email, password, role, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)",
      [name, email, hash, role || "editor", ts, ts]
    );
    const user = await queryOne("SELECT id, name, email, role, createdAt FROM User WHERE id = ?", [result.insertId]);
    await audit(req, "criar", "usuário", user.name);
    res.status(201).json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id — update user
router.put("/users/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, email, password, role } = req.body;
    if (!name || !email) return res.status(400).json({ error: "Nome e e-mail são obrigatórios" });
    const conflict = await queryOne("SELECT id FROM User WHERE email = ? AND id != ?", [email, id]);
    if (conflict) return res.status(409).json({ error: "E-mail já está em uso" });
    const fields = ["name = ?", "email = ?", "role = ?", "updatedAt = ?"];
    const params = [name, email, role || "editor", now()];
    if (password) { fields.push("password = ?"); params.push(await bcrypt.hash(password, 10)); }
    params.push(id);
    await query(`UPDATE User SET ${fields.join(", ")} WHERE id = ?`, params);
    const user = await queryOne("SELECT id, name, email, role, createdAt FROM User WHERE id = ?", [id]);
    await audit(req, "editar", "usuário", user ? user.name : `#${id}`);
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/:id — delete user (can't delete self)
router.delete("/users/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: "Você não pode excluir sua própria conta" });
    const target = await queryOne("SELECT name FROM User WHERE id = ?", [id]);
    await query("DELETE FROM User WHERE id = ?", [id]);
    await audit(req, "excluir", "usuário", target ? target.name : `#${id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
