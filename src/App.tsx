import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Login from "./pages/Login";
import MainLayout from "./layout/MainLayout";
import { ConfiguracionProvider } from "./context/ConfiguracionContext";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import { Spinner } from "./components/ui";

// Cada pantalla se descarga solo cuando se abre: la app carga más rápido
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Recetas = lazy(() => import("./pages/Recetas"));
const Ventas = lazy(() => import("./pages/Ventas"));
const Inventario = lazy(() => import("./pages/Inventario"));
const Reportes = lazy(() => import("./pages/Reportes"));
const Usuarios = lazy(() => import("./pages/Usuarios"));
const Insumos = lazy(() => import("./pages/Insumos"));
const Calculadora = lazy(() => import("./pages/Calculadora"));
const Adicionales = lazy(() => import("./pages/Adicionales"));
const PreciosVenta = lazy(() => import("./pages/PreciosVenta"));
const Configuracion = lazy(() => import("./pages/Configuracion"));
const Clientes = lazy(() => import("./pages/Clientes"));
const Cotizaciones = lazy(() => import("./pages/Cotizaciones"));
const Gastos = lazy(() => import("./pages/Gastos"));
const Chats = lazy(() => import("./pages/Chats"));

function App() {
  return (
    <AuthProvider>
      <ConfiguracionProvider>
        <BrowserRouter>
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route path="/login" element={<Login />} />

              <Route
                element={
                  <ProtectedRoute>
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<Dashboard />} />
                <Route path="/cotizaciones" element={<Cotizaciones />} />
                <Route path="/ventas" element={<Ventas />} />
                <Route path="/chats" element={<Chats />} />
                <Route path="/clientes" element={<Clientes />} />
                <Route path="/recetas" element={<Recetas />} />
                <Route path="/inventario" element={<Inventario />} />
                <Route path="/insumos" element={<Insumos />} />
                <Route path="/adicionales" element={<Adicionales />} />
                <Route path="/calculadora" element={<Calculadora />} />
                <Route path="/precios" element={<PreciosVenta />} />
                <Route path="/gastos" element={<Gastos />} />
                <Route path="/reportes" element={<Reportes />} />
                <Route path="/usuarios" element={<Usuarios />} />
                <Route path="/configuracion" element={<Configuracion />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ConfiguracionProvider>
    </AuthProvider>
  );
}

export default App;
