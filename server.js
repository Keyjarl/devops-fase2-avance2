// server.js (COMPLETO) - Solución 2: /orders devuelve ARREGLO (no paginado)

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();

// ===== MIDDLEWARE =====
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos (index.html / css / js) desde /public
app.use(express.static(path.join(__dirname, "public")));

// ===== CONFIG =====
const PORT = process.env.PORT || 3000;
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/devops_fase1";

// ===== DB CONNECT =====
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ Conectado a MongoDB (devops_fase1)"))
  .catch((err) => console.error("❌ Error MongoDB:", err.message));

// ===== MODELOS =====

// Productos (para Compras / Productos)
const ProductSchema = new mongoose.Schema(
  {
    sku: String,
    nombre: String,
    precio: Number,
    stock: Number,
  },
  { collection: "products" }
);
const Product = mongoose.model("Product", ProductSchema);

// Órdenes
const OrderSchema = new mongoose.Schema(
  {
    solicitante: String,
    area: String,
    descripcion: String,
    estatus: String,
    fechaCreacion: String,

    // compras (carrito)
    items: [
      {
        sku: String,
        nombre: String,
        precio: Number,
        qty: Number,
      },
    ],
    total: Number,
  },
  { collection: "orders" }
);

const Order = mongoose.model("Order", OrderSchema);

// ===== RUTAS =====

// Ruta prueba rápida
app.get("/", (req, res) => {
  res.send("API funcionando ✅");
});

// ✅ SOLUCIÓN 2: Obtener órdenes (modo SIMPLE como antes: devuelve ARREGLO)
app.get("/orders", async (req, res) => {
  try {
    const orders = await Order.find().sort({ _id: -1 }).limit(2000);
    res.json(orders); // <-- ARREGLO
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Crear orden simple (sin compras)
app.post("/orders", async (req, res) => {
  try {
    const { solicitante, area, descripcion } = req.body;

    if (!solicitante || !area || !descripcion) {
      return res.status(400).json({ error: "Faltan campos obligatorios" });
    }

    const nueva = await Order.create({
      solicitante,
      area,
      descripcion,
      estatus: "Pendiente",
      fechaCreacion: new Date().toISOString().slice(0, 10),
      items: [],
      total: 0,
    });

    res.status(201).json(nueva);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ✅ Actualizar estatus de una orden (CRUD)
app.put("/orders/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { estatus } = req.body;

    const estatusValidos = ["Pendiente", "Aprobada", "Rechazada"];
    if (!estatusValidos.includes(estatus)) {
      return res.status(400).json({ error: "Estatus inválido" });
    }

    const updated = await Order.findByIdAndUpdate(id, { estatus }, { new: true });
    if (!updated) return res.status(404).json({ error: "Orden no encontrada" });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== PRODUCTOS =====
app.get("/products", async (req, res) => {
  try {
    const products = await Product.find().sort({ nombre: 1 }).limit(5000);
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Crear producto (opcional)
app.post("/products", async (req, res) => {
  try {
    const { sku, nombre, precio, stock } = req.body;

    if (!sku || !nombre) {
      return res.status(400).json({ error: "SKU y nombre son obligatorios" });
    }

    const nuevo = await Product.create({
      sku,
      nombre,
      precio: Number(precio || 0),
      stock: Number(stock || 0),
    });

    res.status(201).json(nuevo);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== ORDEN CON COMPRAS =====
// Guardar orden con items y total (tu interfaz de Compras/Productos)
app.post("/orders-with-items", async (req, res) => {
  try {
    const { solicitante, area, descripcion, items } = req.body;

    if (!solicitante || !area || !descripcion) {
      return res.status(400).json({ error: "Faltan campos obligatorios" });
    }

    const cleanItems = Array.isArray(items) ? items : [];
    const total = cleanItems.reduce((sum, it) => sum + (Number(it.precio) || 0) * (Number(it.qty) || 0), 0);

    const nueva = await Order.create({
      solicitante,
      area,
      descripcion,
      estatus: "Pendiente",
      fechaCreacion: new Date().toISOString().slice(0, 10),
      items: cleanItems,
      total,
    });

    res.status(201).json(nueva);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== SERVIR INDEX =====
// (por si no cae con static)
app.get("/app", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ===== START =====
app.listen(PORT, () => {
  console.log(`✅ Backend corriendo en http://localhost:${PORT}`);
});