import React, { useEffect, useState, useMemo } from "react";
import "./Home.css";

export default function Home() {
  const API_BASE = "https://jsonplaceholder.typicode.com/users";

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // UI & table state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const pageSizeOptions = [10, 25, 50, 100];

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState({ key: "id", dir: "asc" });

  // Filters (popup)
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({ firstName: "", lastName: "", email: "", department: "" });

  // Modal for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", department: "" });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Infinite scroll toggle (optional)
  const [infiniteScroll, setInfiniteScroll] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  async function fetchUsers() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(API_BASE);
      if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
      const data = await res.json();
      const normalized = data.map((u) => {
        const [firstName, ...rest] = (u.name || "").split(" ");
        const lastName = rest.join(" ") || "";
        return {
          id: u.id,
          firstName: firstName || "",
          lastName: lastName,
          email: u.email || "",
          department: (u.company && u.company.name) || "",
          raw: u,
        };
      });
      setUsers(normalized);
    } catch (err) {
      console.error(err);
      setError(err.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  const processedUsers = useMemo(() => {
    let list = [...users];
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(
        (u) =>
          u.firstName.toLowerCase().includes(s) ||
          u.lastName.toLowerCase().includes(s) ||
          u.email.toLowerCase().includes(s) ||
          u.department.toLowerCase().includes(s)
      );
    }

    if (filters.firstName) list = list.filter((u) => u.firstName.toLowerCase().includes(filters.firstName.toLowerCase()));
    if (filters.lastName) list = list.filter((u) => u.lastName.toLowerCase().includes(filters.lastName.toLowerCase()));
    if (filters.email) list = list.filter((u) => u.email.toLowerCase().includes(filters.email.toLowerCase()));
    if (filters.department) list = list.filter((u) => u.department.toLowerCase().includes(filters.department.toLowerCase()));

    const key = sortBy.key;
    const dir = sortBy.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const A = (a[key] || "").toString().toLowerCase();
      const B = (b[key] || "").toString().toLowerCase();
      if (A < B) return -1 * dir;
      if (A > B) return 1 * dir;
      return 0;
    });

    return list;
  }, [users, search, filters, sortBy]);

  const total = processedUsers.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages]);

  const pagedUsers = useMemo(() => {
    if (infiniteScroll) {
      return processedUsers.slice(0, page * pageSize);
    }
    const start = (page - 1) * pageSize;
    return processedUsers.slice(start, start + pageSize);
  }, [processedUsers, page, pageSize, infiniteScroll]);

  function openAdd() {
    setEditingUser(null);
    setForm({ firstName: "", lastName: "", email: "", department: "" });
    setFormErrors({});
    setModalOpen(true);
  }

  function openEdit(user) {
    setEditingUser(user);
    setForm({ firstName: user.firstName, lastName: user.lastName, email: user.email, department: user.department });
    setFormErrors({});
    setModalOpen(true);
  }

  function validateForm() {
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = "First name required";
    if (!form.lastName.trim()) errs.lastName = "Last name required";
    if (!form.email.trim()) errs.email = "Email required";
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email";
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validateForm();
    setFormErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    try {
      if (editingUser) {
        const payload = { id: editingUser.id, name: `${form.firstName} ${form.lastName}`, email: form.email, company: { name: form.department } };
        const res = await fetch(`${API_BASE}/${editingUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`Update failed: ${res.status}`);
        setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? { ...u, firstName: form.firstName, lastName: form.lastName, email: form.email, department: form.department } : u)));
      } else {
        const payload = { name: `${form.firstName} ${form.lastName}`, email: form.email, company: { name: form.department } };
        const res = await fetch(API_BASE, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (!res.ok) throw new Error(`Create failed: ${res.status}`);
        const created = await res.json();
        const newUser = { id: created.id || Date.now(), firstName: form.firstName, lastName: form.lastName, email: form.email, department: form.department };
        setUsers((prev) => [newUser, ...prev]);
        setPage(1);
      }
      setModalOpen(false);
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(user) {
    if (!window.confirm(`Delete user ${user.firstName} ${user.lastName}?`)) return;
    try {
      const res = await fetch(`${API_BASE}/${user.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
    } catch (err) {
      alert(`Error deleting: ${err.message}`);
    }
  }

  function toggleSort(key) {
    setSortBy((s) => {
      if (s.key === key) return { key, dir: s.dir === "asc" ? "desc" : "asc" };
      return { key, dir: "asc" };
    });
  }

  useEffect(() => {
    if (!infiniteScroll) return;
    function onScroll() {
      const nearBottom = window.innerHeight + window.scrollY >= document.body.offsetHeight - 200;
      if (nearBottom) {
        setPage((p) => Math.min(totalPages, p + 1));
      }
    }
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [infiniteScroll, totalPages]);

  return (
    <div className="app">
      <header className="header">
        <h1>Users CRUD</h1>
        <div className="header-actions">
          <button className="button" onClick={openAdd}>Add User</button>
          <button className="button" onClick={() => setFiltersOpen(true)}>Filters</button>
          <label className="checkbox">
            <input type="checkbox" checked={infiniteScroll} onChange={(e) => { setInfiniteScroll(e.target.checked); setPage(1); }} /> Infinite scroll
          </label>
        </div>
      </header>

      <section className="controls">
        <div className="search-sort">
          <input placeholder="Search by name / email / department" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="input" />
          <label>Page size:
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="select">
              {pageSizeOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <div className="sort-buttons">
            <button className="link" onClick={() => toggleSort('firstName')}>First Name{sortBy.key==='firstName' ? (sortBy.dir==='asc' ? ' ▲' : ' ▼') : ''}</button>
            <button className="link" onClick={() => toggleSort('lastName')}>Last Name{sortBy.key==='lastName' ? (sortBy.dir==='asc' ? ' ▲' : ' ▼') : ''}</button>
            <button className="link" onClick={() => toggleSort('email')}>Email{sortBy.key==='email' ? (sortBy.dir==='asc' ? ' ▲' : ' ▼') : ''}</button>
            <button className="link" onClick={() => toggleSort('department')}>Department{sortBy.key==='department' ? (sortBy.dir==='asc' ? ' ▲' : ' ▼') : ''}</button>
          </div>
        </div>
        <div>{loading ? 'Loading...' : `Total: ${total} users`}</div>
      </section>

      {error && <div className="error">Error: {error}</div>}

      <div className="tableWrapper">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>First Name</th>
              <th>Last Name</th>
              <th>Email</th>
              <th>Department</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pagedUsers.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.firstName}</td>
                <td>{u.lastName}</td>
                <td>{u.email}</td>
                <td>{u.department}</td>
                <td>
                  <button className="smallButton" onClick={() => openEdit(u)}>Edit</button>
                  <button className="smallButton" onClick={() => handleDelete(u)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!infiniteScroll && (
        <div className="pager">
          <button className="button" disabled={page<=1} onClick={() => setPage(1)}>First</button>
          <button className="button" disabled={page<=1} onClick={() => setPage((p) => Math.max(1,p-1))}>Prev</button>
          <span>Page {page} / {totalPages}</span>
          <button className="button" disabled={page>=totalPages} onClick={() => setPage((p) => Math.min(totalPages, p+1))}>Next</button>
          <button className="button" disabled={page>=totalPages} onClick={() => setPage(totalPages)}>Last</button>
        </div>
      )}

      {filtersOpen && (
        <div className="modalBackdrop" onClick={() => setFiltersOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Filters</h3>
            <label>First Name<input value={filters.firstName} onChange={(e) => setFilters((f) => ({ ...f, firstName: e.target.value }))} className="input" /></label>
            <label>Last Name<input value={filters.lastName} onChange={(e) => setFilters((f) => ({ ...f, lastName: e.target.value }))} className="input" /></label>
            <label>Email<input value={filters.email} onChange={(e) => setFilters((f) => ({ ...f, email: e.target.value }))} className="input" /></label>
            <label>Department<input value={filters.department} onChange={(e) => setFilters((f) => ({ ...f, department: e.target.value }))} className="input" /></label>
            <div className="modal-actions">
              <button className="button" onClick={() => { setFilters({ firstName: '', lastName: '', email: '', department: '' }); }}>Clear</button>
              <button className="button" onClick={() => setFiltersOpen(false)}>Apply</button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="modalBackdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{editingUser ? 'Edit User' : 'Add User'}</h3>
            <form onSubmit={handleSubmit}>
              <label>First Name
                <input value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} className="input" />
                {formErrors.firstName && <div className="fieldErr">{formErrors.firstName}</div>}
              </label>
              <label>Last Name
                <input value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} className="input" />
                {formErrors.lastName && <div className="fieldErr">{formErrors.lastName}</div>}
              </label>
              <label>Email
                <input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="input" />
                {formErrors.email && <div className="fieldErr">{formErrors.email}</div>}
              </label>
              <label>Department
                <input value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} className="input" />
              </label>

              <div className="modal-actions">
                <button type="button" className="button" onClick={() => setModalOpen(false)} disabled={submitting}>Cancel</button>
                <button type="submit" className="button" disabled={submitting}>{submitting ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

