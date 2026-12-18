const MOCK = import.meta.env.VITE_MOCK === 'true';

const fake = {
  zones: [{ _id: 'z1', name: 'Centre' }, { _id: 'z2', name: 'Campus' }],
  bins: [
    { _id: 'b1', binId: 'BIN-01', zoneId: 'z1', deviceId: 'esp32-01', threshold: 80, fillLevel: 45, source: 'simulated' },
    { _id: 'b2', binId: 'BIN-02', zoneId: 'z1', deviceId: 'esp32-01', threshold: 80, fillLevel: 88, source: 'simulated' }
  ],
  users: [{ _id: 'u1', email: 'admin@etu.uae.ac.ma', role: 'ADMIN' }],
  devices: [{ _id: 'd1', deviceId: 'esp32-01', zoneId: 'z1', status: 'online' }],
  alerts: [{ _id: 'a1', binId: 'BIN-02', message: 'Poubelle presque pleine', createdAt: new Date().toISOString() }],
  commands: [],
  emptyings: []
};

function mockApi(path, method, body) {
  const url = new URL(path, 'http://x');
  const [name, id, action] = url.pathname.slice(1).split('/');
  if (name === 'auth') {
    const role = body.email.startsWith('admin') ? 'ADMIN' : 'USER';
    return { token: 'faux', user: { email: body.email, role } };
  }
  if (name === 'measurements') {
    return Array.from({ length: 12 }, (_, i) => ({
      timestamp: new Date(Date.now() - (11 - i) * 3600000).toISOString(), fillLevel: 20 + i * 5 }));
  }
  if (name === 'priority') {
    return [...fake.bins].sort((a, b) => b.fillLevel - a.fillLevel)
      .map(b => ({ binId: b.binId, score: b.fillLevel / 100 }));
  }
  if (action === 'empty') {
    fake.bins.find(b => b._id === id).fillLevel = 0;
    fake.emptyings.push({ _id: String(Date.now()), binId: id, createdAt: new Date().toISOString() });
    return {};
  }
  if (action === 'command') {
    fake.commands.push({ _id: String(Date.now()), deviceId: id, led: body.led, createdAt: new Date().toISOString() });
    return {};
  }
  if (method === 'POST') fake[name].push({ ...body, _id: String(Date.now()) });
  if (method === 'PUT') Object.assign(fake[name].find(x => x._id === id), body);
  if (method === 'DELETE') fake[name] = fake[name].filter(x => x._id !== id);
  return structuredClone(fake[name]);
}

export async function api(path, method = 'GET', body) {
  if (MOCK) return mockApi(path, method, body);
  const token = sessionStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) throw new Error('Erreur ' + res.status);
  return res.status === 204 ? {} : res.json();
}