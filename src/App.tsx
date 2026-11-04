import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Productos from "./pages/Productos";
import Recetas from "./pages/Recetas";
import Ventas from "./pages/Ventas";
import MainLayout from "./layout/MainLayout";
import Inventario from "./pages/Inventario";
import Reportes from "./pages/Reportes";
import Usuarios from "./pages/Usuarios";
import Insumos from "./pages/Insumos";
import Calculadora from "./pages/Calculadora";
import Adicionales from "./pages/Adicionales";
import PreciosVenta from "./pages/PreciosVenta";
import { ConfiguracionProvider } from "./context/ConfiguracionContext";
import Configuracion from "./pages/Configuracion";
import Clientes from "./pages/Clientes";
import Cotizaciones from "./pages/Cotizaciones";
import Gastos from "./pages/Gastos";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <AuthProvider>
      <ConfiguracionProvider>
      <BrowserRouter>
      <Routes>

  <Route path="/login" element={<Login />} />

  <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>

  <Route path="/insumos" element={<Insumos />} />  

  <Route path="/calculadora" element={<Calculadora />} />

  <Route path="/adicionales" element={<Adicionales />} />
  
  <Route path="/precios" element={<PreciosVenta />} />

  <Route path="/configuracion" element={<Configuracion />} />

  <Route path="/clientes" element={<Clientes />} />

  <Route path="/cotizaciones" element={<Cotizaciones />} />

  <Route path="/gastos" element={<Gastos />} />
  
    <Route
     path="/inventario"
    element={<Inventario />}
    />

    <Route
    path="/reportes"
    element={<Reportes />}
    />

    <Route
    path="/usuarios"
  element={<Usuarios />}
    />

    <Route
      path="/"
      element={<Dashboard />}
    />

    <Route
      path="/productos"
      element={<Productos />}
    />

    <Route
      path="/recetas"
      element={<Recetas />}
    />

    <Route
      path="/ventas"
      element={<Ventas />}
    />

  </Route>

</Routes>
    </BrowserRouter>
    </ConfiguracionProvider>
    </AuthProvider>
  );
}

export default App;