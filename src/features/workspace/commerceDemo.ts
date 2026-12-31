// =====================================================
// TYPES
// =====================================================

export type DemoItem = {
  category: string;
  name: string;
  code: string;
  hsn: string;
  quantity: number;
  rate: number;
};

export type DemoInvoice = {
  number: string;
  date: string;
  rfq: string;
  items: DemoItem[];
};

export type DemoPurchase = {
  id: string;
  store: string;
  storeCode: string;
  supplier: string;
  supplierCode: string;
  invoices: DemoInvoice[];
};

export type DemoOrder = {
  number: string;
  quotation: string;
  date: string;
  status: "Pending" | "Completed";
  amount: number;
  totalItems: number;
  sentItems: number;
  items: DemoItem[];
};

export type DemoSale = {
  id: string;
  store: string;
  storeCode: string;
  customer: string;
  customerCode: string;
  gst: string;
  orders: DemoOrder[];
};

// =====================================================
// COMMON FUNCTIONS
// =====================================================

const serial = (n: number) =>
  String(n).padStart(4, "0");

export const itemsValue = (
  items: DemoItem[]
): number =>
  items.reduce(
    (sum, item) =>
      sum + item.quantity * item.rate,
    0
  );

// =====================================================
// DUMMY STORES
// =====================================================

const stores = [
  {
    store: "Basai Store",
    storeCode: "BAS001",
  },
  {
    store: "Sector 48 Store",
    storeCode: "SEC048",
  },
  {
    store: "Central Warehouse",
    storeCode: "CWH001",
  },
];

// =====================================================
// DUMMY PRODUCTS
// =====================================================

const products: DemoItem[] = [
  {
    category: "Safety",
    name: "Safety Helmet",
    code: "SH-001",
    hsn: "6506",
    quantity: 100,
    rate: 450,
  },
  {
    category: "Electrical",
    name: "Copper Cable",
    code: "CBL-002",
    hsn: "8544",
    quantity: 100,
    rate: 1200,
  },
  {
    category: "Tools",
    name: "Tool Kit",
    code: "TK-003",
    hsn: "8206",
    quantity: 20,
    rate: 1750,
  },
];

// =====================================================
// DUMMY SUPPLIERS
// =====================================================

const suppliers = [
  "ABC Electricals",
  "Demo Safety Solutions",
  "Demo Industrial Supplies",
  "Demo Hardware",
  "Demo Electrical Traders",
];

// =====================================================
// PURCHASE EXPORT
// =====================================================

export const demoPurchases: DemoPurchase[] =
  suppliers.map((supplier, index) => ({
    id: "vendor-" + index,

    ...stores[index % stores.length],

    supplier,

    supplierCode:
      "VND-" + serial(index + 1),

    invoices: Array.from(
      { length: 3 },
      (_, j) => ({
        number:
          "INV-2026-" +
          serial(index * 3 + j + 1),

        date:
          "2026-12-" +
          (26 - j - index),

        rfq:
          "RFQ-2026-" +
          serial(index * 3 + j + 1),

        items: products.map((item) => ({
          ...item,

          quantity:
            item.quantity * (j + 1),
        })),
      })
    ),
  }));

// =====================================================
// DUMMY CUSTOMERS
// =====================================================

const customers = [
  "Demo Construction",
  "Demo Engineering",
  "Demo Infra",
  "Demo Projects",
  "Demo Interiors",
  "Demo Electrical",
];

// =====================================================
// SALES EXPORT
// =====================================================

export const demoSales: DemoSale[] =
  customers.map((customer, index) => ({
    id: "customer-" + index,

    ...stores[index % stores.length],

    customer,

    customerCode:
      "CUS-" + serial(index + 1),

    gst: "Not provided (demo)",

    orders: Array.from(
      { length: 3 },
      (_, j): DemoOrder => {
        const items = products.map(
          (item) => ({
            ...item,

            quantity:
              item.quantity * (j + 1),
          })
        );

        const totalItems = items.reduce(
          (sum, item) =>
            sum + item.quantity,
          0
        );

        const number = serial(
          index * 3 + j + 1
        );

        const completed =
          (index + j) % 2 === 1;

        return {
          number:
            "SO-2026-" + number,

          quotation:
            "QT-2026-" + number,

          date:
            "2026-12-" +
            (26 - j - index),

          status: completed
            ? "Completed"
            : "Pending",

          amount: itemsValue(items),

          totalItems,

          sentItems: completed
            ? totalItems
            : 0,

          items,
        };
      }
    ),
  }));