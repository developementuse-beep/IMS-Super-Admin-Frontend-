import {
  Building2,
  Warehouse,
  Store,
  Users,
  UsersRound,
  Truck,
  Boxes,
  Package,
  PackageCheck,
  PackageMinus,
  PackageX,
  ClipboardList,
  ClipboardCheck,
  FileText,
  FileClock,
  Receipt,
  IndianRupee,
  Calculator,
  ChartNoAxesCombined,
  ChartColumnIncreasing,
  ShoppingCart,
  Undo2,
  RotateCcw,
  CircleCheck,
  CircleX,
  Clock3,
  Layers,
  ListOrdered,
  type LucideIcon,
} from "lucide-react";

// =====================================================
// CARD ICON MAPPING
// =====================================================

export function getCardIcon(label: string): LucideIcon {
  const name = label
    .toLowerCase()
    .replace(/\(\s*real\s*time\s*\)/gi, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  // =====================================================
  // STOCK STATUS
  // =====================================================

  if (name.includes("out of stock")) {
    return PackageX;
  }

  if (name.includes("low stock")) {
    return PackageMinus;
  }

  if (name === "in stock") {
    return PackageCheck;
  }

  // =====================================================
  // PURCHASE AND SALES RETURNS
  // =====================================================

  if (name.includes("purchase return")) {
    return RotateCcw;
  }

  if (name.includes("sales return")) {
    return Undo2;
  }

  // =====================================================
  // PENDING RECORDS
  // =====================================================

  if (
    name.includes("pending") &&
    (
      name.includes("rfq") ||
      name.includes("quotation")
    )
  ) {
    return FileClock;
  }

  if (
    name.includes("pending") &&
    (
      name.includes("approval") ||
      name.includes("grn")
    )
  ) {
    return ClipboardCheck;
  }

  if (name.includes("grn") && name.includes("approved")) {
    return PackageCheck;
  }

  // =====================================================
  // APPROVAL STATUS
  // =====================================================

  if (name.includes("pending")) {
    return Clock3;
  }

  if (
    name.includes("rejected") ||
    name.includes("cancelled")
  ) {
    return CircleX;
  }

  if (
    name.includes("approved") ||
    name.includes("completed")
  ) {
    return CircleCheck;
  }

  // =====================================================
  // COMPANY AND STORES
  // =====================================================

  if (name.includes("compan")) {
    return Building2;
  }

  if (name.includes("active store")) {
    return Warehouse;
  }

  if (name.includes("store")) {
    return Store;
  }

  // =====================================================
  // EMPLOYEES
  // =====================================================

  if (
    name.includes("employee") ||
    name.includes("staff") ||
    name.includes("user")
  ) {
    return UsersRound;
  }

  // =====================================================
  // SUPPLIERS AND CUSTOMERS
  // =====================================================

  if (
    name.includes("supplier") ||
    name.includes("vendor")
  ) {
    return Truck;
  }

  if (
    name.includes("customer") ||
    name.includes("client")
  ) {
    return Users;
  }

  // =====================================================
  // QUANTITY
  // =====================================================

  if (
    name.includes("quantity") ||
    /\bqty\b/.test(name)
  ) {
    return ListOrdered;
  }

  // =====================================================
  // ITEMS
  // =====================================================

  if (
    name.includes("item") ||
    name.includes("product")
  ) {
    return Boxes;
  }

  // =====================================================
  // SKU AND CATEGORIES
  // =====================================================

  if (
    name.includes("sku") ||
    name.includes("categor")
  ) {
    return Layers;
  }

  // =====================================================
  // FINANCIAL VALUES
  // =====================================================

  if (
    name.includes("gst") ||
    name.includes("tax")
  ) {
    return Calculator;
  }

  if (
    name.includes("value") ||
    name.includes("amount") ||
    name.includes("revenue") ||
    name.includes("cost")
  ) {
    return IndianRupee;
  }

  // =====================================================
  // INVENTORY
  // =====================================================

  if (
    name.includes("received order") ||
    name.includes("stock in")
  ) {
    return PackageCheck;
  }

  if (name.includes("stock out")) {
    return PackageMinus;
  }

  if (
    name.includes("stock") ||
    name.includes("inventory")
  ) {
    return Package;
  }

  // =====================================================
  // RFQ AND QUOTATIONS
  // =====================================================

  if (
    name.includes("rfq") ||
    name.includes("quotation")
  ) {
    return FileText;
  }

  // =====================================================
  // GRN
  // =====================================================

  if (name.includes("grn")) {
    return PackageCheck;
  }

  // =====================================================
  // INVOICES
  // =====================================================

  if (
    name.includes("invoice") ||
    name.includes("bill")
  ) {
    return Receipt;
  }

  // =====================================================
  // APPROVALS AND DOCUMENTS
  // =====================================================

  if (name.includes("approval")) {
    return ClipboardCheck;
  }

  if (
    name.includes("packing list") ||
    name.includes("delivery challan")
  ) {
    return ClipboardList;
  }

  // =====================================================
  // SALES ORDERS
  // =====================================================

  if (
    name.includes("sales order") ||
    /\bsos?\b/.test(name) ||
    name.includes("order")
  ) {
    return ShoppingCart;
  }

  // =====================================================
  // PURCHASE
  // =====================================================

  if (name.includes("purchase")) {
    return ShoppingCart;
  }

  // =====================================================
  // SALES
  // =====================================================

  if (name.includes("sale")) {
    return ChartNoAxesCombined;
  }

  // =====================================================
  // REPORTS
  // =====================================================

  if (name.includes("report")) {
    return ChartColumnIncreasing;
  }

  // =====================================================
  // DEFAULT ICON
  // =====================================================

  return ClipboardList;
}

// =====================================================
// COMMON CARD ICON COMPONENT
// =====================================================

export default function CardIcon({
  label,
}: {
  label: string;
}) {
  const Icon = getCardIcon(label);

  return (
    <Icon
      size={22}
      strokeWidth={1.8}
      aria-hidden="true"
    />
  );
}