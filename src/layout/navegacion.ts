import {
  BookOpen,
  Calculator,
  ChartColumn,
  Egg,
  FileText,
  Gift,
  LayoutDashboard,
  LucideIcon,
  MessageCircle,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  Tags,
  UserCog,
  Users,
} from "lucide-react";

export interface Enlace {
  ruta: string;
  texto: string;
  icono: LucideIcon;
}

export interface GrupoMenu {
  titulo: string;
  enlaces: Enlace[];
}

// Agrupado por flujo de trabajo: vender, producir, controlar el dinero
export const MENU: GrupoMenu[] = [
  {
    titulo: "",
    enlaces: [{ ruta: "/", texto: "Inicio", icono: LayoutDashboard }],
  },
  {
    titulo: "Ventas",
    enlaces: [
      { ruta: "/cotizaciones", texto: "Cotizaciones", icono: FileText },
      { ruta: "/ventas", texto: "Ventas y pedidos", icono: ShoppingBag },
      { ruta: "/chats", texto: "Chats", icono: MessageCircle },
      { ruta: "/clientes", texto: "Clientes", icono: Users },
    ],
  },
  {
    titulo: "Producción",
    enlaces: [
      { ruta: "/recetas", texto: "Recetas", icono: BookOpen },
      { ruta: "/inventario", texto: "Inventario", icono: Package },
      { ruta: "/insumos", texto: "Insumos", icono: Egg },
      { ruta: "/adicionales", texto: "Adicionales", icono: Gift },
      { ruta: "/calculadora", texto: "Calculadora", icono: Calculator },
    ],
  },
  {
    titulo: "Finanzas",
    enlaces: [
      { ruta: "/precios", texto: "Precios de venta", icono: Tags },
      { ruta: "/gastos", texto: "Gastos", icono: Receipt },
      { ruta: "/reportes", texto: "Reportes", icono: ChartColumn },
    ],
  },
  {
    titulo: "Ajustes",
    enlaces: [
      { ruta: "/usuarios", texto: "Usuarios", icono: UserCog },
      { ruta: "/configuracion", texto: "Configuración", icono: Settings },
    ],
  },
];

export function tituloDeRuta(ruta: string): string {
  for (const g of MENU) {
    for (const e of g.enlaces) {
      if (e.ruta === ruta || (e.ruta !== "/" && ruta.startsWith(e.ruta + "/"))) {
        return e.texto;
      }
    }
  }
  return "";
}
