        import React, { useEffect, useMemo, useState } from "react";
import { LayoutDashboard, Package, Bike, LogOut, Search, Plus, MapPin, Clock3, CheckCircle2, Truck, Menu, X, Eye, Pencil, Ban, ChevronRight, CircleUserRound } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";
async function apiRequest(path, token, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || `Error ${response.status} al comunicarse con el servidor.`);
  return data;
}

const STATUSES = ["Pendiente", "Asignado", "En tránsito", "Entregado", "Cancelado"];
const nextStates = {
  "Pendiente": ["Asignado", "Cancelado"],
  "Asignado": ["En tránsito", "Cancelado"],
  "En tránsito": ["Entregado", "Cancelado"],
  "Entregado": [], "Cancelado": []
};
const moneyDate = (value) => new Date(value).toLocaleDateString("es-CO", {day:"2-digit", month:"short", year:"numeric"});
const courierName = (id, couriers) => couriers.find(c => c.id === Number(id))?.name || "Sin asignar";

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("rutacontrol_token") || "");
  const [logged, setLogged] = useState(() => Boolean(localStorage.getItem("rutacontrol_token")));
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("operador@rutacontrol.com");
  const [password, setPassword] = useState("demo123");
  const [loginError, setLoginError] = useState("");
  const [page, setPage] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState("");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({customer:"",contact:"",origin:"Bodega principal",destination:"",description:""});
  const [courierForm, setCourierForm] = useState({name:"",phone:"",capacity:4});
  
  useEffect(() => {
  const savedToken = localStorage.getItem("rutacontrol_token");

  if (!savedToken) return;

  async function loadSavedSession() {
    try {
      const [meData, ordersData, couriersData] = await Promise.all([
        apiRequest("/api/me", savedToken),
        apiRequest("/api/orders", savedToken),
        apiRequest("/api/couriers", savedToken)
      ]);

      setToken(savedToken);
      setUser(meData.user);
      setOrders(ordersData);
      setCouriers(couriersData);
      setLogged(true);
    } catch (error) {
      localStorage.removeItem("rutacontrol_token");
      setToken("");
      setLogged(false);
      setUser(null);
      setNotice("Tu sesión expiró o no fue posible recuperar los datos. Inicia sesión nuevamente.");
    }
  }

  loadSavedSession();
}, []);

  const visibleOrders = useMemo(() => orders.filter(o =>
    (filter === "Todos" || o.status === filter) &&
    [o.code,o.customer,o.destination].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [orders, filter, query]);
  const counts = useMemo(() => Object.fromEntries(STATUSES.map(s => [s, orders.filter(o=>o.status===s).length])), [orders]);

  async function login(e) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setLoginError("Ingresa un correo electrónico válido.");
    if (password.length < 6) return setLoginError("La contraseña debe tener al menos 6 caracteres.");
    setLoginError("");
    try {
      const result = await apiRequest("/api/auth/login", "", {
        method: "POST", body: JSON.stringify({ email, password })
      });
      localStorage.setItem("rutacontrol_token", result.token);
setToken(result.token);

      const [ordersData, couriersData] = await Promise.all([
  apiRequest("/api/orders", result.token),
  apiRequest("/api/couriers", result.token)
      ]);
      localStorage.setItem("rutacontrol_token", result.token);
setToken(result.token);
      setUser(result.user);
      setOrders(ordersData);
      setCouriers(couriersData);
      setLogged(true);
      setPage("dashboard");
    } catch (error) {
      setLoginError(error.message || "No fue posible iniciar sesión.");
    }
  }

  function logout() {
    setLogged(false);
    setToken("");
    localStorage.removeItem("rutacontrol_token");
    setUser(null);
    setOrders([]);
    setCouriers([]);
    setSelected(null);
    setPage("dashboard");
  }

  function openNewOrder() {
    setEditing(null); setForm({customer:"",contact:"",origin:"Bodega principal",destination:"",description:""}); setModal("order");
  }
  async function saveOrder(e) {
    e.preventDefault();
    if (!form.customer.trim() || !form.contact.trim() || !form.origin.trim() || !form.destination.trim()) return;
    try {
      if (editing) {const updated = await apiRequest(`/api/orders/${editing.id}`, token, {
          method: "PUT", body: JSON.stringify(form)
        });
        setOrders(old => old.map(o => o.id === updated.id ? updated : o));
        setSelected(old => old?.id === updated.id ? updated : old);
        setNotice("Los datos del pedido fueron actualizados.");
      } else {
        const created = await apiRequest("/api/orders", token, {
          method: "POST", body: JSON.stringify(form)
        });
        setOrders(old => [created, ...old]);
        setNotice("Pedido creado correctamente.");
      }
      setModal("");
      setPage("orders");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function changeStatus(order, status) {
    if (!nextStates[order.status]?.includes(status)) return;
    try {
      const updated = await apiRequest(`/api/orders/${order.id}/status`, token, {
        method: "PATCH", body: JSON.stringify({ status })
      });
      setOrders(old => old.map(o => o.id === updated.id ? updated : o));
      setSelected(updated);
      setNotice(`Pedido ${order.code}: estado actualizado a ${status}.`);
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function assign(order, courierId) {
    try {
      const updated = await apiRequest(`/api/orders/${order.id}/assign`, token, {
        method: "PATCH", body: JSON.stringify({ courierId: Number(courierId) })
      });
      setOrders(old => old.map(o => o.id === updated.id ? updated : o));
      setSelected(updated);
      setNotice("Repartidor asignado correctamente.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function addCourier(e) {
    e.preventDefault();
    if (!courierForm.name.trim() || !courierForm.phone.trim() || Number(courierForm.capacity) < 1) return;
    try {
      const created = await apiRequest("/api/couriers", token, {
        method: "POST",
        body: JSON.stringify({ ...courierForm, capacity: Number(courierForm.capacity) })
      });
      setCouriers(old => [...old, created]);
      setCourierForm({name:"",phone:"",capacity:4});
      setModal("");
      setNotice("Repartidor registrado correctamente.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function toggleCourier(courier) {
    try {
      const updated = await apiRequest(`/api/couriers/${courier.id}/active`, token, {
        method: "PATCH", body: JSON.stringify({ active: !courier.active })
      });
      setCouriers(old => old.map(c => c.id === updated.id ? updated : c));
      setNotice(`Repartidor ${updated.active ? "activado" : "desactivado"} correctamente.`);
    } catch (error) {
      setNotice(error.message);
    }
  }

  function editOrder(order) {
    setEditing(order); setForm({customer:order.customer,contact:order.contact,origin:order.origin,destination:order.destination,description:order.description}); setModal("order");
  }
  function nav(target) {setPage(target);setMobileOpen(false);setSelected(null);}

  if (!logged) return <div className="login-shell"><div className="login-card"><div className="brand-mark"><Truck size={26}/></div><p className="eyebrow">GESTIÓN LOGÍSTICA</p><h1>RutaControl</h1><p className="muted">Seguimiento de pedidos y rutas</p><form onSubmit={login} className="login-form"><label>Correo electrónico<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nombre@empresa.com" required /></label><label>Contraseña<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength="6"/></label>{loginError&&<p className="error">{loginError}</p>}<button className="primary full">Iniciar sesión <ChevronRight size={17}/></button></form><div className="demo-hint">Acceso demostrativo: operador@rutacontrol.com · demo123</div></div></div>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen?"open":""}`}><div className="side-brand"><div className="brand-mark small"><Truck size={20}/></div><div><b>RutaControl</b><small>Panel operativo</small></div><button className="icon-btn close-mobile" onClick={()=>setMobileOpen(false)}><X/></button></div><div className="side-label">MENÚ PRINCIPAL</div><nav>
      <button className={page==="dashboard"?"active":""} onClick={()=>nav("dashboard")}><LayoutDashboard/>Resumen</button>
      <button className={page==="orders"?"active":""} onClick={()=>nav("orders")}><Package/>Pedidos <span className="nav-count">{orders.length}</span></button>
      <button className={page==="couriers"?"active":""} onClick={()=>nav("couriers")}><Bike/>Repartidores</button>
    </nav><div className="sidebar-bottom"><div className="user-chip"><div className="avatar">{(user?.name || "U").split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</div><div><b>{user?.name || "Usuario"}</b><small>{user?.role || "Operador"}</small></div></div><button className="logout" onClick={logout}><LogOut size={17}/> Cerrar sesión</button></div></aside>
    <main className="main-area"><header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileOpen(true)}><Menu/></button><div className="breadcrumb">Operaciones <span>/</span> {page==="dashboard"?"Resumen":page==="orders"?"Pedidos":"Repartidores"}</div><div className="top-user"><span className="online-dot"></span><span>Sesión activa</span><CircleUserRound size={20}/></div></header>
      <div className="content">
        {notice&&<div className="notice"><CheckCircle2 size={17}/>{notice}<button onClick={()=>setNotice("")}>×</button></div>}
        {page==="dashboard"&&<><div className="page-heading"><div><p className="eyebrow">VISTA GENERAL</p><h1>Panel principal</h1><p className="muted">Resumen del estado operativo de tus entregas.</p></div><button className="primary" onClick={openNewOrder}><Plus size={18}/> Crear pedido</button></div>
          <div className="stats-grid">{[["Pendientes",counts["Pendiente"],"orange"],["Asignados",counts["Asignado"],"blue"],["En tránsito",counts["En tránsito"],"purple"],["Entregados",counts["Entregado"],"green"]].map(([label,value,color])=><div className="stat-card" key={label}><div className={`stat-icon ${color}`}><Package size={20}/></div><div><span>{label}</span><strong>{value}</strong><small>Pedidos registrados</small></div></div>)}</div>
          <section className="panel"><div className="panel-head"><div><h2>Pedidos recientes</h2><p className="muted">Actividad más reciente del sistema</p></div><button className="text-btn" onClick={()=>nav("orders")}>Ver todos <ChevronRight size={16}/></button></div><OrderTable orders={orders.slice(0,4)} couriers={couriers} onView={o=>{setSelected(o);setPage("detail")}} onEdit={editOrder}/></section>
          <div className="bottom-grid"><section className="panel"><div className="panel-head"><div><h2>Distribución de pedidos</h2><p className="muted">Por estado actual</p></div></div><div className="distribution">{STATUSES.map(s=><div className="dist-row" key={s}><span>{s}</span><div className="bar-track"><div className={`bar ${s.toLowerCase().replace(" ","-")}`} style={{width:`${orders.length?counts[s]/orders.length*100:0}%`}}/></div><b>{counts[s]}</b></div>)}</div></section><section className="panel route-card"><div className="route-illustration"><MapPin size={28}/><div className="route-line"></div><MapPin size={28}/></div><h3>Seguimiento centralizado</h3><p className="muted">Consulta el historial de cada pedido y conoce su último estado registrado.</p><button className="secondary" onClick={()=>nav("orders")}>Consultar pedidos <ChevronRight size={16}/></button></section></div>
        </>}
        {page==="orders"&&<><div className="page-heading"><div><p className="eyebrow">OPERACIÓN</p><h1>Gestión de pedidos</h1><p className="muted">Crea, consulta y administra las entregas.</p></div><button className="primary" onClick={openNewOrder}><Plus size={18}/> Crear pedido</button></div><section className="panel"><div className="toolbar"><div className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por código, cliente o destino..."/></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option>Todos</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></div><OrderTable orders={visibleOrders} couriers={couriers} onView={o=>{setSelected(o);setPage("detail")}} onEdit={editOrder}/>{visibleOrders.length===0&&<div className="empty">No se encontraron pedidos con esos criterios.</div>}</section></>}
        {page==="detail"&&selected&&<><div className="page-heading"><div><p className="eyebrow">DETALLE DEL PEDIDO</p><h1>{selected.code}</h1><p className="muted">Información general, estado e historial de seguimiento.</p></div><button className="secondary" onClick={()=>nav("orders")}>← Volver a pedidos</button></div><div className="detail-grid"><section className="panel"><div className="panel-head"><h2>Información del envío</h2><Status status={selected.status}/></div><div className="info-grid"><Info label="Cliente" value={selected.customer}/><Info label="Contacto" value={selected.contact}/><Info label="Origen" value={selected.origin}/><Info label="Destino" value={selected.destination}/><Info label="Descripción" value={selected.description}/><Info label="Fecha de creación" value={moneyDate(selected.created)}/><Info label="Repartidor" value={courierName(selected.courierId,couriers)}/></div><div className="action-area"><h3>Acciones operativas</h3><div className="action-row"><select defaultValue="" onChange={e=>e.target.value&&assign(selected,e.target.value)}><option value="">Asignar / reasignar repartidor</option>{couriers.filter(c=>c.active).map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select><select defaultValue="" onChange={e=>e.target.value&&changeStatus(selected,e.target.value)}><option value="">Actualizar estado</option>{(nextStates[selected.status]||[]).map(s=><option key={s}>{s}</option>)}</select></div><p className="helper">Las opciones de estado se limitan a las transiciones permitidas para el estado actual.</p></div></section><section className="panel"><div className="panel-head"><div><h2>Historial del pedido</h2><p className="muted">Línea de tiempo cronológica</p></div><Clock3 size={19}/></div><div className="timeline">{[...selected.history].reverse().map((h,i)=><div className="timeline-item" key={i}><div className="timeline-dot"></div><div><b>{h.title}</b><small>{h.date}</small><p>{h.detail}</p></div></div>)}</div><div className="location-note"><MapPin size={18}/><div><b>Ubicación más reciente</b><p>Sin coordenadas reportadas en esta demostración.</p></div></div></section></div></>}
        {page==="couriers"&&<><div className="page-heading"><div><p className="eyebrow">RECURSOS</p><h1>Repartidores</h1><p className="muted">Administra la disponibilidad y capacidad operativa.</p></div><button className="primary" onClick={()=>setModal("courier")}><Plus size={18}/> Nuevo repartidor</button></div><section className="panel"><div className="courier-grid">{couriers.map(c=>{const active=orders.filter(o=>o.courierId===c.id&&["Asignado","En tránsito"].includes(o.status)).length;return <div className="courier-card" key={c.id}><div className="courier-top"><div className="avatar large">{c.name.split(" ").map(x=>x[0]).slice(0,2).join("")}</div><span className={`availability ${c.active?"available":"unavailable"}`}>{c.active?"Activo":"Inactivo"}</span></div><h3>{c.name}</h3><p className="muted">{c.phone}</p><div className="capacity"><span>Pedidos activos</span><b>{active} / {c.capacity}</b></div><div className="bar-track"><div className="bar blue" style={{width:`${Math.min(100,active/c.capacity*100)}%`}}/></div><button className="secondary full" onClick={()=>toggleCourier(c)}>{c.active?"Desactivar":"Activar"} repartidor</button></div>})}</div></section></>}
      </div>
    </main>
    {modal==="order"&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setModal("")}><div className="modal"><div className="modal-head"><div><p className="eyebrow">PEDIDOS</p><h2>{editing?"Editar pedido":"Crear nuevo pedido"}</h2></div><button className="icon-btn" onClick={()=>setModal("")}><X/></button></div><form onSubmit={saveOrder} className="modal-form"><label>Nombre del cliente<input value={form.customer} onChange={e=>setForm({...form,customer:e.target.value})} required maxLength="120"/></label><label>Contacto<input value={form.contact} onChange={e=>setForm({...form,contact:e.target.value})} required maxLength="80"/></label><label>Origen<input value={form.origin} onChange={e=>setForm({...form,origin:e.target.value})} required/></label><label>Destino<input value={form.destination} onChange={e=>setForm({...form,destination:e.target.value})} required/></label><label className="wide">Descripción<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows="3" maxLength="300"/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal("")}>Cancelar</button><button className="primary">{editing?"Guardar cambios":"Registrar pedido"}</button></div></form></div></div>}
    {modal==="courier"&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setModal("")}><div className="modal compact"><div className="modal-head"><h2>Nuevo repartidor</h2><button className="icon-btn" onClick={()=>setModal("")}><X/></button></div><form onSubmit={addCourier} className="modal-form single"><label>Nombre completo<input value={courierForm.name} onChange={e=>setCourierForm({...courierForm,name:e.target.value})} required/></label><label>Teléfono<input value={courierForm.phone} onChange={e=>setCourierForm({...courierForm,phone:e.target.value})} required/></label><label>Capacidad de pedidos activos<input type="number" min="1" max="20" value={courierForm.capacity} onChange={e=>setCourierForm({...courierForm,capacity:e.target.value})} required/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal("")}>Cancelar</button><button className="primary">Guardar repartidor</button></div></form></div></div>}
  </div>;
}

function Status({status}) {return <span className={`status ${status.toLowerCase().replace(" ","-")}`}>{status}</span>}
function Info({label,value}) {return <div className="info-item"><small>{label}</small><b>{value||"—"}</b></div>}
function OrderTable({orders,couriers,onView,onEdit}) {return <div className="table-wrap"><table><thead><tr><th>Código</th><th>Cliente</th><th>Estado</th><th>Repartidor</th><th>Fecha</th><th>Acciones</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td><b className="code">{o.code}</b></td><td>{o.customer}</td><td><Status status={o.status}/></td><td>{courierName(o.courierId,couriers)}</td><td>{moneyDate(o.created)}</td><td><div className="row-actions"><button title="Ver seguimiento" onClick={()=>onView(o)}><Eye size={16}/></button><button title="Editar pedido" onClick={()=>onEdit(o)} disabled={["Entregado","Cancelado"].includes(o.status)}><Pencil size={16}/></button></div></td></tr>)}</tbody></table></div>}
export default App;
