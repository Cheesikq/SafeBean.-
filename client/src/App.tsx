import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Home from './pages/Home';
import TextView from './pages/TextView';
import Admin from './pages/Admin';

function AppRoutes() {
  const { user } = useAuth();
  return (
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
        <Route path="/" element={user ? <Home /> : <Navigate to="/login" />} />
          <Route path="/text/:shortId" element={<TextView />} />
          <Route path="/admin" element={user ? <Admin /> : <Navigate to="/login" />} />
      </Routes>
  );
}

export default function App() {
  return (
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
  );
}