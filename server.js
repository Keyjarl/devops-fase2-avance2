const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const path = require("path");

const app = express();

// ===== CONFIG =====
const PORT = process.env.PORT || 3000;
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/devops_fase1";

// Para clase/demo. En producción va en .env
const JWT_SECRET = process.env.JWT_SECRET || "devops_fase2_secret";

// ===== MIDDLEWARE =====
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// ===== DB =====
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ Conectado a MongoDB (devops_fase1)"))
  .catch((err) => console.error("❌ Error MongoDB:", err.message));

// ===== USUARIOS DEMO =====
const USERS = [
  { username: "admin", password: "admin123", role: "admin" },
  { username: "user", password: "user123", role: "user" },
];

// ===== MODELOS =====

// Inventario (antes products)
const ProductSchema = new mongoose.Schema(
  {
    sku: String,
    nombre: String,
    categoria: String,
    precio: Number,
    disponibles: Number, // <-- IMPORTANTE (antes stock)
    activo: { type: Boolean, default: true },
  },
  { collection: "products" }
);
const Product = mongoose.model("Product", ProductSchema);

// Órdenes
const OrderSchema = new mongoose.Schema(
  {
    createdBy: { type: String, required: true }, // username del que creó

    solicitante: String,
    area: String,
    descripcion: String,

    productoSku: String,
    productoNombre: String,
    cantidad: Number,
    precioUnitario: Number,
    total: Number,

    estatus: { type: String, default: "Pendiente" },
    fechaCreacion: String,
  },
  { collection: "orders" }
);
const Order = mongoose.model("Order", OrderSchema);

// ===== AUTH HELPERS =====
function authRequired(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: "No token" });

  try {
    req.user = jwt.verify(token, JWT_SECRET); // { username, role }
    next();
  } catch {
    return res.status(401).json({ error: "Token inválido" });
  }
}

function adminOnly(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Solo admin" });
  }
  next();
}

function todayYYYYMMDD() {
  return new Date().toISOString().slice(0, 10);
}

// ===== UI =====
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ===== AUTH =====
app.post("/auth/login", (req, res) => {
  const { username, password } = req.body;

  const found = USERS.find(
    (u) => u.username === username && u.password === password
  );

  if (!found) return res.status(401).json({ error: "Credenciales incorrectas" });

  const token = jwt.sign(
    { username: found.username, role: found.role },
    JWT_SECRET,
    { expiresIn: "8h" }
  );

  res.json({ token, username: found.username, role: found.role });
});

// ===== INVENTARIO =====

// Ver productos (inventario) - ambos roles
app.get("/products", authRequired, async (req, res) => {
  try {
    const products = await Product.find({ activo: true }).sort({ nombre: 1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: actualizar disponibles (inventario)
app.put("/products/:id/disponibles", authRequired, adminOnly, async (req, res) => {
  try {
    const { disponibles } = req.body;
    const n = Number(disponibles);

    if (!Number.isFinite(n) || n < 0) {
      return res.status(400).json({ error: "disponibles inválido" });
    }

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      { disponibles: n },
      { new: true }
    );

    if (!updated) return res.status(404).json({ error: "Producto no encontrado" });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== ÓRDENES =====

// Ver órdenes:
// - admin: todas
// - user: solo las suyas
app.get("/orders", authRequired, async (req, res) => {
  try {
    const filter =
      req.user.role === "admin" ? {} : { createdBy: req.user.username };

    const orders = await Order.find(filter).sort({ _id: -1 }).limit(2000);
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Crear orden (admin o user): baja inventario
app.post("/orders", authRequired, async (req, res) => {
  try {
    const { username } = req.user;
    const { solicitante, area, descripcion, productId, cantidad } = req.body;

    if (!solicitante || !area || !descripcion || !productId) {
      return res.status(400).json({ error: "Faltan campos obligatorios" });
    }

    const qty = Number(cantidad || 1);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: "Cantidad inválida" });
    }

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ error: "Producto no encontrado" });

    if (product.disponibles < qty) {
      return res.status(400).json({ error: "No hay suficientes disponibles" });
    }

    // ✅ baja inventario
    product.disponibles -= qty;
    await product.save();

    const total = Number(product.precio || 0) * qty;

    const order = await Order.create({
      createdBy: username,
      solicitante,
      area,
      descripcion,

      productoSku: product.sku,
      productoNombre: product.nombre,
      cantidad: qty,
      precioUnitario: Number(product.precio || 0),
      total,

      estatus: "Pendiente",
      fechaCreacion: todayYYYYMMDD(),
    });

    res.status(201).json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: aprobar/rechazar/pendiente
app.put("/orders/:id/status", authRequired, adminOnly, async (req, res) => {
  try {
    const { estatus } = req.body;

    const valid = ["Pendiente", "Aprobada", "Rechazada"];
    if (!valid.includes(estatus)) {
      return res.status(400).json({ error: "Estatus inválido" });
    }

    const updated = await Order.findByIdAndUpdate(
      req.params.id,
      { estatus },
      { new: true }
    );

    if (!updated) return res.status(404).json({ error: "Orden no encontrada" });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: eliminar orden (y opcionalmente podrías regresar inventario, pero hoy no)
app.delete("/orders/:id", authRequired, adminOnly, async (req, res) => {
  try {
    const deleted = await Order.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Orden no encontrada" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== START =====
app.listen(PORT, () => {
  console.log(`🚀 Backend corriendo en http://localhost:${PORT}`);
});