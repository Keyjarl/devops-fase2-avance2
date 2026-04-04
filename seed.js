// seed.js (compatible con tu server.js actual)
const mongoose = require("mongoose");

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/devops_fase1";

// ===== Esquemas IGUAL que en server.js =====
const ProductSchema = new mongoose.Schema(
  {
    sku: String,
    nombre: String,
    categoria: String,
    precio: Number,
    disponibles: Number,
    activo: { type: Boolean, default: true },
  },
  { collection: "products" }
);

const OrderSchema = new mongoose.Schema(
  {
    createdBy: { type: String, required: true },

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

const Product = mongoose.model("Product", ProductSchema);
const Order = mongoose.model("Order", OrderSchema);

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function todayYYYYMMDD() {
  return new Date().toISOString().slice(0, 10);
}

async function run() {
  const howMany = Number(process.argv[2] || 200); // default 200
  const mode = process.argv[3] || "both"; // "orders" | "products" | "both"
  const who = process.argv[4] || "user"; // "admin" o "user" para createdBy

  console.log("Conectando a:", MONGO_URI);
  await mongoose.connect(MONGO_URI);

  const areas = ["Compras", "IT", "Contabilidad", "Almacén", "Ventas", "Ruta"];
  const estatusList = ["Pendiente", "Aprobada", "Rechazada"];
  const solicitantes = ["Roberto Elizondo", "Juan López", "María Sánchez", "Luis García"];

  // ===== Productos base =====
  let products = await Product.find({ activo: true }).limit(50);

  if (products.length === 0) {
    const base = [
      { sku: "MON-24", nombre: "Monitor 24 pulgadas", precio: 2999, disponibles: 50, categoria: "Periféricos" },
      { sku: "MOU-01", nombre: "Mouse inalámbrico", precio: 299, disponibles: 200, categoria: "Periféricos" },
      { sku: "KEY-01", nombre: "Teclado mecánico", precio: 899, disponibles: 100, categoria: "Periféricos" },
      { sku: "CAB-01", nombre: "Cable HDMI", precio: 149, disponibles: 300, categoria: "Accesorios" },
      { sku: "USB-32", nombre: "Memoria USB 32GB", precio: 199, disponibles: 250, categoria: "Almacenamiento" },
      { sku: "HDD-1T", nombre: "Disco duro 1TB", precio: 999, disponibles: 80, categoria: "Almacenamiento" },
      { sku: "CHA-01", nombre: "Silla ergonómica", precio: 3499, disponibles: 20, categoria: "Mobiliario" },
      { sku: "PAP-A4", nombre: "Paquete papel A4", precio: 129, disponibles: 500, categoria: "Oficina" },
    ];
    await Product.insertMany(base);
    products = await Product.find({ activo: true }).limit(50);
    console.log("Productos base creados:", products.length);
  }

  const bulkProducts = [];
  const bulkOrders = [];

  if (mode === "products" || mode === "both") {
    for (let i = 0; i < howMany; i++) {
      bulkProducts.push({
        sku: `SKU-${Date.now()}-${i}`,
        nombre: `Producto demo ${i + 1}`,
        precio: randInt(50, 5000),
        disponibles: randInt(1, 500),
        categoria: pick(["Periféricos", "Oficina", "Accesorios", "Almacenamiento", "Mobiliario"]),
        activo: true,
      });
    }
  }

  if (mode === "orders" || mode === "both") {
    for (let i = 0; i < howMany; i++) {
      const p = pick(products);
      const qty = randInt(1, 5);
      const total = Number(p.precio || 0) * qty;

      bulkOrders.push({
        createdBy: who,
        solicitante: pick(solicitantes),
        area: pick(areas),
        descripcion: `Orden demo #${i + 1}`,
        productoSku: p.sku,
        productoNombre: p.nombre,
        cantidad: qty,
        precioUnitario: Number(p.precio || 0),
        total,
        estatus: pick(estatusList),
        fechaCreacion: todayYYYYMMDD(),
      });
    }
  }

  console.log("Insertando...");
  const start = Date.now();

  if (bulkProducts.length) await Product.insertMany(bulkProducts);
  if (bulkOrders.length) await Order.insertMany(bulkOrders);

  const end = Date.now();
  console.log(`Listo ✅ Insertados en ${(end - start)} ms`);
  console.log(`Productos insertados: ${bulkProducts.length}`);
  console.log(`Órdenes insertadas: ${bulkOrders.length}`);

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((e) => {
  console.error("Error:", e);
  process.exit(1);
});