// seed.js
const mongoose = require("mongoose");

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/devops_fase1";

// === Esquemas (deben coincidir con tu app) ===
const ProductSchema = new mongoose.Schema(
  {
    sku: String,
    nombre: String,
    precio: Number,
    stock: Number,
    categoria: String,
    createdAt: Date,
  },
  { collection: "products" } // <-- si tu colección se llama diferente, cámbiala
);

const OrderSchema = new mongoose.Schema(
  {
    solicitante: String,
    area: String,
    descripcion: String,
    estatus: String,
    fechaCreacion: String,
    items: [
      {
        sku: String,
        nombre: String,
        precio: Number,
        cantidad: Number,
        subtotal: Number,
      },
    ],
    total: Number,
    createdAt: Date,
  },
  { collection: "orders" } // <-- igual, cambia si tu colección se llama diferente
);

const Product = mongoose.model("Product", ProductSchema);
const Order = mongoose.model("Order", OrderSchema);

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

async function run() {
  const howMany = Number(process.argv[2] || 1000); // default 1000
  const mode = process.argv[3] || "orders"; // "orders" o "products" o "both"

  console.log("Conectando a:", MONGO_URI);
  await mongoose.connect(MONGO_URI);

  const areas = ["Compras", "IT", "Contabilidad", "Almacén", "Ventas", "Ruta"];
  const estatusList = ["Pendiente", "Aprobada", "Rechazada"];
  const solicitantes = [
    "Roberto Elizondo",
    "Juan López",
    "María Sánchez",
    "Luis García",
    "Ana Torres",
    "Pedro Ramírez",
  ];

  // === Asegurar que existan productos base (si no hay, crea algunos) ===
  let products = await Product.find().limit(50);
  if (products.length === 0) {
    const base = [
      { sku: "MON-24", nombre: "Monitor 24 pulgadas", precio: 2999, stock: 50, categoria: "Periféricos" },
      { sku: "MOU-01", nombre: "Mouse inalámbrico", precio: 299, stock: 200, categoria: "Periféricos" },
      { sku: "KEY-01", nombre: "Teclado mecánico", precio: 899, stock: 100, categoria: "Periféricos" },
      { sku: "CAB-01", nombre: "Cable HDMI", precio: 149, stock: 300, categoria: "Accesorios" },
      { sku: "USB-32", nombre: "Memoria USB 32GB", precio: 199, stock: 250, categoria: "Almacenamiento" },
      { sku: "HDD-1T", nombre: "Disco duro 1TB", precio: 999, stock: 80, categoria: "Almacenamiento" },
      { sku: "CHA-01", nombre: "Silla ergonómica", precio: 3499, stock: 20, categoria: "Mobiliario" },
      { sku: "PAP-A4", nombre: "Paquete papel A4", precio: 129, stock: 500, categoria: "Oficina" },
    ];
    await Product.insertMany(base.map(p => ({ ...p, createdAt: new Date() })));
    products = await Product.find().limit(50);
    console.log("Productos base creados:", products.length);
  }

  const bulkProducts = [];
  const bulkOrders = [];

  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10); // YYYY-MM-DD

  if (mode === "products" || mode === "both") {
    for (let i = 0; i < howMany; i++) {
      bulkProducts.push({
        sku: `SKU-${Date.now()}-${i}`,
        nombre: `Producto demo ${i + 1}`,
        precio: randInt(50, 5000),
        stock: randInt(1, 500),
        categoria: pick(["Periféricos", "Oficina", "Accesorios", "Almacenamiento", "Mobiliario"]),
        createdAt: new Date(),
      });
    }
  }

  if (mode === "orders" || mode === "both") {
    for (let i = 0; i < howMany; i++) {
      const itemsCount = randInt(1, 4);
      const items = [];
      let total = 0;

      for (let j = 0; j < itemsCount; j++) {
        const p = pick(products);
        const cantidad = randInt(1, 5);
        const subtotal = p.precio * cantidad;
        total += subtotal;
        items.push({
          sku: p.sku,
          nombre: p.nombre,
          precio: p.precio,
          cantidad,
          subtotal,
        });
      }

      bulkOrders.push({
        solicitante: pick(solicitantes),
        area: pick(areas),
        descripcion: `Orden generada para prueba de carga #${i + 1}`,
        estatus: pick(estatusList),
        fechaCreacion: dateStr,
        items,
        total,
        createdAt: new Date(),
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