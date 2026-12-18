import { useState } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Crud from './pages/Crud';

export default function App() {
  const [user, setUser] = useState(JSON.parse(sessionStorage.getItem('user')));
  if (!user) return <Login onLogin={setUser} />;
  const admin = user.role === 'ADMIN';

  function logout() {
    sessionStorage.clear();
    setUser(null);
  }

  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Tableau de bord</Link>
        {admin && <Link to="/admin">Administration</Link>}
        <button onClick={logout}>Quitter ({user.role})</button>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/admin" element={admin ? (
            <>
              <Crud name="bins" fields={['binId', 'zoneId', 'deviceId', 'threshold']} />
              <Crud name="zones" fields={['name']} />
              <Crud name="users" fields={['email', 'password', 'role']} />
              <Crud name="devices" fields={['deviceId', 'zoneId']} />
            </>
          ) : <Navigate to="/" />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}