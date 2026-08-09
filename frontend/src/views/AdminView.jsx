import React, { useState, useEffect } from 'react';
import { apiCall } from '../api/client';

export default function AdminView({ currentUser, onSelfSuspended }) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'profiles', 'shops', 'categories', 'dispatch'
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [shops, setShops] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState(null);

  // Profile management form states
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState('customer');
  // Rider sub-form states
  const [newUserLicense, setNewUserLicense] = useState('');
  const [newUserLicensePhoto, setNewUserLicensePhoto] = useState('');
  const [newUserVehicleType, setNewUserVehicleType] = useState('bicycle');
  const [newUserRcNumber, setNewUserRcNumber] = useState('');
  const [newUserRcPhoto, setNewUserRcPhoto] = useState('');
  const [newUserVehicleNumber, setNewUserVehicleNumber] = useState('');
  const [newUserVehiclePhoto, setNewUserVehiclePhoto] = useState('');
  // Inspect rider credential modal
  const [inspectingRider, setInspectingRider] = useState(null);

  // Shop management form states
  const [newShopOwnerId, setNewShopOwnerId] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [newShopCategory, setNewShopCategory] = useState('');
  const [newShopDesc, setNewShopDesc] = useState('');
  const [newShopBanner, setNewShopBanner] = useState('');
  const [newShopAddress, setNewShopAddress] = useState('');
  const [newShopLat, setNewShopLat] = useState('28.6139');
  const [newShopLng, setNewShopLng] = useState('77.2090');
  const [editingShop, setEditingShop] = useState(null);

  // Catalog item management states
  const [selectedShopCatalog, setSelectedShopCatalog] = useState(null);
  const [catalogItems, setCatalogItems] = useState([]);
  const [newItemName, setNewItemName] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [newItemImage, setNewItemImage] = useState('');
  const [editingItem, setEditingItem] = useState(null);

  // Category management states
  const [newCatId, setNewCatId] = useState('');
  const [newCatName, setNewCatName] = useState('');

  // Dispatch state
  const [assigningOrder, setAssigningOrder] = useState(null);
  const [selectedRiderId, setSelectedRiderId] = useState('');

  useEffect(() => {
    fetchAdminData();
    fetchShopsData();
    fetchCategoriesData();
  }, []);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const statsData = await apiCall('/api/admin/stats');
      setStats(statsData);

      const usersData = await apiCall('/api/admin/users');
      setUsers(usersData);

      const ordersData = await apiCall('/api/orders');
      setOrders(ordersData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchShopsData = async () => {
    try {
      const shopsData = await apiCall('/api/shops');
      setShops(shopsData);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCategoriesData = async () => {
    try {
      const data = await apiCall('/api/categories');
      setCategories(data);
      if (data.length > 0) {
        setNewShopCategory(data[0]._id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Profile actions
  const handleStartEditUser = (user) => {
    setEditingUser(user);
    setNewUserName(user.name || '');
    setNewUserEmail(user.email || '');
    setNewUserPassword(''); // Keep blank to prevent showing cleartext password
    setNewUserPhone(user.phone || '');
    setNewUserRole(user.role || 'customer');
    
    // Rider specific fields if delivery boy
    setNewUserLicense(user.licenseNumber || '');
    setNewUserLicensePhoto(user.licensePhoto || '');
    setNewUserVehicleType(user.vehicleType || 'bicycle');
    setNewUserRcNumber(user.rcNumber || '');
    setNewUserRcPhoto(user.rcPhoto || '');
    setNewUserVehicleNumber(user.vehicleNumber || '');
    setNewUserVehiclePhoto(user.vehiclePhoto || '');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      let riderFields = {};
      if (newUserRole === 'delivery') {
        riderFields = {
          licenseNumber: newUserLicense,
          licensePhoto: newUserLicensePhoto,
          vehicleType: newUserVehicleType,
          rcNumber: newUserVehicleType !== 'bicycle' ? newUserRcNumber : '',
          rcPhoto: newUserVehicleType !== 'bicycle' ? newUserRcPhoto : '',
          vehicleNumber: newUserVehicleNumber,
          vehiclePhoto: newUserVehiclePhoto
        };
      }

      if (editingUser) {
        // Edit existing user
        await apiCall(`/api/admin/users/${editingUser._id || editingUser.id}`, 'PATCH', {
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          phone: newUserPhone.trim(),
          role: newUserRole,
          password: newUserPassword || undefined, // Only update password if provided
          ...riderFields
        });
        alert('User account updated successfully!');
      } else {
        // Create new user
        await apiCall('/api/admin/users', 'POST', {
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          password: newUserPassword,
          phone: newUserPhone.trim(),
          role: newUserRole,
          ...riderFields
        });
        alert('User account created successfully!');
      }

      // Reset form
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserPhone('');
      setNewUserLicense('');
      setNewUserLicensePhoto('');
      setNewUserRcNumber('');
      setNewUserRcPhoto('');
      setNewUserVehicleNumber('');
      setNewUserVehiclePhoto('');
      setEditingUser(null);
      await fetchAdminData();
    } catch (err) {
      alert(err.message || 'Failed to save user account');
    }
  };

  const handleToggleUserStatus = async (userId) => {
    try {
      const data = await apiCall(`/api/admin/users/${userId}`, 'PATCH');
      if (currentUser.id === userId && data.status === 'suspended') {
        onSelfSuspended();
        alert("Your account has been deactivated. Logging out.");
        return;
      }
      await fetchAdminData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (window.confirm("Are you sure you want to permanently delete this user account? This will clean up all associated shops/orders.")) {
      try {
        await apiCall(`/api/admin/users/${userId}`, 'DELETE');
        alert("User account deleted successfully.");
        await fetchAdminData();
        await fetchShopsData();
      } catch (err) {
        alert(err.message || "Failed to delete user.");
      }
    }
  };

  // Shop operations
  const handleCreateShop = async (e) => {
    e.preventDefault();
    try {
      await apiCall('/api/admin/shops', 'POST', {
        owner_id: newShopOwnerId,
        name: newShopName.trim(),
        category: newShopCategory,
        description: newShopDesc.trim(),
        image: newShopBanner.trim() || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600',
        address: newShopAddress,
        latitude: parseFloat(newShopLat),
        longitude: parseFloat(newShopLng)
      });
      alert('Shop registered successfully!');
      setNewShopOwnerId('');
      setNewShopName('');
      setNewShopDesc('');
      setNewShopBanner('');
      setNewShopAddress('');
      await fetchShopsData();
      await fetchAdminData();
    } catch (err) {
      alert(err.message || 'Failed to create shop');
    }
  };

  const handleEditShopDetails = async (e) => {
    e.preventDefault();
    try {
      await apiCall(`/api/admin/shops/${editingShop._id}`, 'PATCH', {
        name: newShopName.trim(),
        category: newShopCategory,
        description: newShopDesc.trim(),
        image: newShopBanner.trim(),
        address: newShopAddress,
        latitude: parseFloat(newShopLat),
        longitude: parseFloat(newShopLng)
      });
      alert('Shop details updated successfully!');
      setEditingShop(null);
      setNewShopName('');
      setNewShopDesc('');
      setNewShopBanner('');
      setNewShopAddress('');
      await fetchShopsData();
    } catch (err) {
      alert(err.message || 'Failed to update shop details');
    }
  };

  const handleStartEditShop = (shop) => {
    setEditingShop(shop);
    setNewShopName(shop.name);
    setNewShopCategory(shop.category);
    setNewShopDesc(shop.description || '');
    setNewShopBanner(shop.image || '');
    setNewShopAddress(shop.address || '');
    const lng = shop.location?.coordinates?.[0] || 77.2090;
    const lat = shop.location?.coordinates?.[1] || 28.6139;
    setNewShopLat(lat.toString());
    setNewShopLng(lng.toString());
  };

  const handleDeleteShop = async (shopId) => {
    if (window.confirm("Are you sure you want to permanently delete this shop and all its inventory items?")) {
      try {
        await apiCall(`/api/admin/shops/${shopId}`, 'DELETE');
        alert("Shop deleted successfully.");
        await fetchShopsData();
        await fetchAdminData();
      } catch (err) {
        alert(err.message || "Failed to delete shop.");
      }
    }
  };

  // Catalog item operations
  const handleInspectCatalog = async (shop) => {
    setSelectedShopCatalog(shop);
    try {
      const details = await apiCall(`/api/shops/${shop._id || shop.id}`);
      setCatalogItems(details.items);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateOrUpdateItem = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        // Edit item
        await apiCall(`/api/admin/items/${editingItem._id}`, 'PATCH', {
          name: newItemName.trim(),
          description: newItemDesc.trim(),
          price: parseFloat(newItemPrice),
          quantity: parseInt(newItemQty),
          image: newItemImage.trim()
        });
        alert('Product item details updated successfully!');
      } else {
        // Create item
        await apiCall('/api/admin/items', 'POST', {
          shop_id: selectedShopCatalog._id,
          name: newItemName.trim(),
          description: newItemDesc.trim(),
          price: parseFloat(newItemPrice),
          quantity: parseInt(newItemQty),
          image: newItemImage.trim() || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=300'
        });
        alert('Product item added to shop inventory successfully!');
      }
      setNewItemName('');
      setNewItemDesc('');
      setNewItemPrice('');
      setNewItemQty('');
      setNewItemImage('');
      setEditingItem(null);
      await handleInspectCatalog(selectedShopCatalog);
    } catch (err) {
      alert(err.message || 'Failed to manage catalog item');
    }
  };

  const handleDeleteCatalogItem = async (itemId) => {
    if (window.confirm("Are you sure you want to permanently delete this item from the store catalog?")) {
      try {
        await apiCall(`/api/admin/items/${itemId}`, 'DELETE');
        alert("Catalog product deleted successfully.");
        await handleInspectCatalog(selectedShopCatalog);
      } catch (err) {
        alert(err.message || "Failed to delete catalog item.");
      }
    }
  };

  // Category operations
  const handleAddCategory = async (e) => {
    e.preventDefault();
    try {
      await apiCall('/api/admin/categories', 'POST', {
        id: newCatId.trim(),
        name: newCatName.trim()
      });
      alert('Global category added successfully!');
      setNewCatId('');
      setNewCatName('');
      await fetchCategoriesData();
    } catch (err) {
      alert(err.message || 'Failed to add category');
    }
  };

  const handleDeleteCategory = async (catId) => {
    if (window.confirm("Are you sure you want to permanently delete this category?")) {
      try {
        await apiCall(`/api/admin/categories/${catId}`, 'DELETE');
        alert('Category deleted successfully.');
        await fetchCategoriesData();
      } catch (err) {
        alert(err.message || 'Failed to delete category');
      }
    }
  };

  // Dispatch Order Assignments
  const handleAssignDispatchRider = async (e) => {
    e.preventDefault();
    if (!selectedRiderId) return;
    try {
      await apiCall(`/api/admin/orders/${assigningOrder._id}/assign`, 'PATCH', {
        delivery_boy_id: selectedRiderId
      });
      alert('Order assigned to dispatch partner successfully!');
      setAssigningOrder(null);
      setSelectedRiderId('');
      await fetchAdminData();
    } catch (err) {
      alert(err.message || 'Failed to assign rider to this order');
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'pending': return 'badge-pending';
      case 'preparing': return 'badge-preparing';
      case 'ready': return 'badge-ready';
      case 'delivering': return 'badge-delivering';
      case 'delivered': return 'badge-delivered';
      default: return 'badge-pending';
    }
  };

  if (loading && !stats) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading Operations Console Center...</div>;
  }

  // Active platform dispatch orders
  const unassignedOrders = orders.filter(o => o.status === 'ready' && !o.delivery_boy_id);
  const registeredRiders = users.filter(u => u.role === 'delivery');

  return (
    <section id="admin-view" className="view-section active">
      <div className="dashboard-header">
        <div className="dashboard-title">
          <h1>Platform Operations Command Center</h1>
          <p>Global metrics audit, dynamic database listings, and ecosystem dispatch logs.</p>
        </div>
      </div>

      {/* Admin Operations Navigation Tabs */}
      <div className="category-bar" style={{ marginBottom: '1.5rem' }}>
        <button className={`category-tab ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => { setActiveTab('overview'); setSelectedShopCatalog(null); setEditingShop(null); }}>Overview</button>
        <button className={`category-tab ${activeTab === 'profiles' ? 'active' : ''}`} onClick={() => { setActiveTab('profiles'); setSelectedShopCatalog(null); setEditingShop(null); }}>Ecosystem Profiles</button>
        <button className={`category-tab ${activeTab === 'shops' ? 'active' : ''}`} onClick={() => { setActiveTab('shops'); setEditingShop(null); }}>Merchant Shops & Catalogs</button>
        <button className={`category-tab ${activeTab === 'categories' ? 'active' : ''}`} onClick={() => { setActiveTab('categories'); setSelectedShopCatalog(null); setEditingShop(null); }}>Dynamic Categories</button>
        <button className={`category-tab ${activeTab === 'dispatch' ? 'active' : ''}`} onClick={() => { setActiveTab('dispatch'); setSelectedShopCatalog(null); setEditingShop(null); }}>Rider Manual Dispatch ({unassignedOrders.length})</button>
      </div>

      {/* ==================== TAB 1: OVERVIEW ==================== */}
      {activeTab === 'overview' && (
        <>
          {/* Metrics Indicators */}
          <div className="metrics-grid" style={{ marginBottom: '2rem' }}>
            <div className="metric-card">
              <div className="metric-icon indigo">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg>
              </div>
              <div className="metric-details">
                <h4>Platform Users</h4>
                <div className="metric-value">{stats?.users || 0}</div>
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-icon emerald">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
              </div>
              <div className="metric-details">
                <h4>Gross Revenue</h4>
                <div className="metric-value">₹{Number(stats?.revenue || 0).toFixed(2)}</div>
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-icon amber">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
              </div>
              <div className="metric-details">
                <h4>Active Merchants</h4>
                <div className="metric-value">{stats?.shops || 0}</div>
              </div>
            </div>
            <div className="metric-card">
              <div className="metric-icon danger">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
              </div>
              <div className="metric-details">
                <h4>Delivered Orders</h4>
                <div className="metric-value">{stats?.orders || 0}</div>
              </div>
            </div>
          </div>

          {/* Ecosystem Deliveries Log */}
          <div className="glass-panel">
            <h3 className="mb-4" style={{ fontSize: '1.25rem', fontWeight: 700 }}>Ecosystem Deliveries Log</h3>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Merchant Shop</th>
                    <th>Recipient</th>
                    <th>Pricing</th>
                    <th>Assigned Courier</th>
                    <th>Current Status</th>
                  </tr>
                </thead>
                <tbody id="admin-orders-table">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center" style={{ color: 'var(--text-muted)', padding: '2rem' }}>No platform orders placed yet.</td>
                    </tr>
                  ) : (
                    orders.map(order => (
                      <tr key={order._id || order.id}>
                        <td className="order-id" style={{ fontSize: '0.85rem' }}>{(order._id || order.id).toUpperCase()}</td>
                        <td>{order.shop_name}</td>
                        <td>{order.customer_name}</td>
                        <td style={{ fontWeight: 700 }}>₹{Number(order.total).toFixed(2)}</td>
                        <td>{order.delivery_boy_name || <em style={{ color: 'var(--text-muted)' }}>Waiting for rider...</em>}</td>
                        <td><span className={`badge ${getStatusBadgeClass(order.status)}`}>{order.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ==================== TAB 2: MASTER PROFILES ==================== */}
      {activeTab === 'profiles' && (
        <div className="shopkeeper-panel-split">
          {/* Create/Edit User Form */}
          <div className="glass-panel" style={{ height: 'fit-content', padding: '1.5rem' }}>
            <h3 className="mb-4" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
              {editingUser ? `Edit Account: ${editingUser.name}` : 'Register Account'}
            </h3>
            <form onSubmit={handleCreateUser}>
              <div className="form-group">
                <label>Full Name</label>
                <input type="text" className="form-control" value={newUserName} onChange={e => setNewUserName(e.target.value)} required placeholder="Arthur Dent" />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input type="email" className="form-control" value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)} required placeholder="arthur@galaxy.com" />
              </div>
              <div className="form-group">
                <label>Mobile Number</label>
                <input type="tel" className="form-control" value={newUserPhone} onChange={e => setNewUserPhone(e.target.value)} required placeholder="+919876543210" />
              </div>
              <div className="form-group">
                <label>Password {editingUser && '(Leave blank to keep current)'}</label>
                <input 
                  type="password" 
                  className="form-control" 
                  value={newUserPassword} 
                  onChange={e => setNewUserPassword(e.target.value)} 
                  required={!editingUser} 
                  placeholder={editingUser ? "••••••••" : "Enter password"} 
                />
              </div>
              <div className="form-group">
                <label>System Role</label>
                <select className="form-control" value={newUserRole} onChange={e => setNewUserRole(e.target.value)} style={{ background: '#1e293b', border: '1px solid var(--bg-card-border)', color: 'var(--text-primary)', width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
                  <option value="customer">Customer</option>
                  <option value="shopkeeper">Shopkeeper</option>
                  <option value="delivery">Delivery Partner (Rider)</option>
                </select>
              </div>

              {/* Conditional Rider Onboarding Fields */}
              {newUserRole === 'delivery' && (
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--bg-card-border)', marginTop: '1rem' }}>
                  <h4 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', marginBottom: '0.5rem' }}>Rider Compliance Docs</h4>
                  <div className="form-group">
                    <label>License Number</label>
                    <input type="text" className="form-control" value={newUserLicense} onChange={e => setNewUserLicense(e.target.value)} required placeholder="DL-14..." />
                  </div>
                  <div className="form-group">
                    <label>License Photo URL</label>
                    <input type="url" className="form-control" value={newUserLicensePhoto} onChange={e => setNewUserLicensePhoto(e.target.value)} required placeholder="https://..." />
                  </div>
                  <div className="form-group">
                    <label>Vehicle Type</label>
                    <select className="form-control" value={newUserVehicleType} onChange={e => setNewUserVehicleType(e.target.value)} style={{ background: '#1e293b', border: '1px solid var(--bg-card-border)', color: 'var(--text-primary)', width: '100%', padding: '0.5rem', borderRadius: 'var(--radius-sm)' }}>
                      <option value="bicycle">Bicycle</option>
                      <option value="scooter">Scooter</option>
                      <option value="motorcycle">Motorcycle</option>
                      <option value="auto">Auto</option>
                      <option value="car">Car</option>
                    </select>
                  </div>
                  {newUserVehicleType !== 'bicycle' && (
                    <>
                      <div className="form-group">
                        <label>RC Number</label>
                        <input type="text" className="form-control" value={newUserRcNumber} onChange={e => setNewUserRcNumber(e.target.value)} required placeholder="DL-3C..." />
                      </div>
                      <div className="form-group">
                        <label>RC Photo URL</label>
                        <input type="url" className="form-control" value={newUserRcPhoto} onChange={e => setNewUserRcPhoto(e.target.value)} required placeholder="https://..." />
                      </div>
                    </>
                  )}
                  <div className="form-group">
                    <label>Plate Number</label>
                    <input type="text" className="form-control" value={newUserVehicleNumber} onChange={e => setNewUserVehicleNumber(e.target.value)} required placeholder="DL..." />
                  </div>
                  <div className="form-group">
                    <label>Vehicle Photo URL</label>
                    <input type="url" className="form-control" value={newUserVehiclePhoto} onChange={e => setNewUserVehiclePhoto(e.target.value)} required placeholder="https://..." />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary btn-full btn-sm" style={{ flex: 1 }}>
                  {editingUser ? 'Update Profile' : 'Add Account'}
                </button>
                {editingUser && (
                  <button 
                    type="button" 
                    className="btn btn-secondary btn-full btn-sm" 
                    style={{ flex: 1 }}
                    onClick={() => {
                      setEditingUser(null);
                      setNewUserName('');
                      setNewUserEmail('');
                      setNewUserPassword('');
                      setNewUserPhone('');
                      setNewUserLicense('');
                      setNewUserLicensePhoto('');
                      setNewUserRcNumber('');
                      setNewUserRcPhoto('');
                      setNewUserVehicleNumber('');
                      setNewUserVehiclePhoto('');
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Accounts Directory */}
          <div className="glass-panel">
            <h3 className="mb-4" style={{ fontSize: '1.25rem', fontWeight: 700 }}>Ecosystem Profiles</h3>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email / Phone</th>
                    <th>Role</th>
                    <th>License / Documents</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u._id || u.id}>
                      <td><strong>{u.name}</strong></td>
                      <td style={{ fontSize: '0.85rem' }}>{u.email}<br/>{u.phone}</td>
                      <td><span className="badge badge-ready" style={{ textTransform: 'capitalize' }}>{u.role}</span></td>
                      <td>
                        {u.role === 'delivery' ? (
                          <button className="btn btn-outline btn-xs" style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }} onClick={() => setInspectingRider(u)}>
                            View Docs
                          </button>
                        ) : '-'}
                      </td>
                      <td><span className={`badge ${u.status === 'active' ? 'badge-delivered' : 'badge-pending'}`}>{u.status}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="table-actions">
                          <button className="btn btn-secondary btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }} onClick={() => handleStartEditUser(u)}>
                            Edit
                          </button>
                          <button className={`btn ${u.status === 'active' ? 'btn-danger' : 'btn-secondary'} btn-xs`} style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }} onClick={() => handleToggleUserStatus(u._id || u.id)}>
                            {u.status === 'active' ? 'Deactivate' : 'Activate'}
                          </button>
                          <button className="btn btn-danger btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem', background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)' }} onClick={() => handleDeleteUser(u._id || u.id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Rider Compliance Credentials Overlay Modal */}
      {inspectingRider && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '600px', background: 'var(--bg-surface)', padding: '1.5rem', borderRadius: 'var(--radius-md)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--bg-card-border)', paddingBottom: '0.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Rider Compliance: {inspectingRider.name}</h3>
              <button className="btn btn-outline btn-xs" onClick={() => setInspectingRider(null)}>Close</button>
            </div>
            <div className="admin-modal-grid" style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
              <div><strong>License Number:</strong> {inspectingRider.licenseNumber || 'N/A'}</div>
              <div><strong>Vehicle Type:</strong> <span style={{ textTransform: 'capitalize' }}>{inspectingRider.vehicleType || 'N/A'}</span></div>
              <div><strong>Plate Number:</strong> {inspectingRider.vehicleNumber || 'N/A'}</div>
              {inspectingRider.vehicleType !== 'bicycle' && (
                <div><strong>RC Number:</strong> {inspectingRider.rcNumber || 'N/A'}</div>
              )}
            </div>
            
            <div className="admin-modal-grid">
              <div>
                <strong style={{ fontSize: '0.8rem', display: 'block', marginBottom: '0.25rem' }}>License Photo</strong>
                {inspectingRider.licensePhoto ? (
                  <img src={inspectingRider.licensePhoto} alt="License" style={{ width: '100%', borderRadius: '8px', border: '1px solid var(--bg-card-border)' }} />
                ) : <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No photo uploaded</span>}
              </div>
              <div>
                <strong style={{ fontSize: '0.8rem', display: 'block', marginBottom: '0.25rem' }}>Vehicle Photo</strong>
                {inspectingRider.vehiclePhoto ? (
                  <img src={inspectingRider.vehiclePhoto} alt="Vehicle" style={{ width: '100%', borderRadius: '8px', border: '1px solid var(--bg-card-border)' }} />
                ) : <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No photo uploaded</span>}
              </div>
              {inspectingRider.vehicleType !== 'bicycle' && (
                <div style={{ gridColumn: 'span 2' }}>
                  <strong style={{ fontSize: '0.8rem', display: 'block', marginBottom: '0.25rem' }}>Registration Certificate (RC) Photo</strong>
                  {inspectingRider.rcPhoto ? (
                    <img src={inspectingRider.rcPhoto} alt="RC Docs" style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--bg-card-border)' }} />
                  ) : <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No photo uploaded</span>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: MERCHANT SHOPS ==================== */}
      {activeTab === 'shops' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {!selectedShopCatalog ? (
            <div className="shopkeeper-panel-split">
              {/* Register Shop Form */}
              <div className="glass-panel" style={{ height: 'fit-content', padding: '1.5rem' }}>
                <h3 className="mb-4" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  {editingShop ? 'Edit Shop Profile' : 'Register Shop'}
                </h3>
                <form onSubmit={editingShop ? handleEditShopDetails : handleCreateShop}>
                  {!editingShop && (
                    <div className="form-group">
                      <label>Affiliated Owner ID</label>
                      <input type="text" className="form-control" value={newShopOwnerId} onChange={e => setNewShopOwnerId(e.target.value)} required placeholder="e.g. u-grocer" />
                    </div>
                  )}
                  <div className="form-group">
                    <label>Store Name</label>
                    <input type="text" className="form-control" value={newShopName} onChange={e => setNewShopName(e.target.value)} required placeholder="FreshMart CP" />
                  </div>
                  <div className="form-group">
                    <label>Category</label>
                    <select className="form-control" value={newShopCategory} onChange={e => setNewShopCategory(e.target.value)} required style={{ background: '#1e293b', border: '1px solid var(--bg-card-border)', color: 'var(--text-primary)', width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
                      {categories.map(cat => (
                        <option key={cat._id} value={cat._id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Physical Address</label>
                    <textarea className="form-control" rows="2" value={newShopAddress} onChange={e => setNewShopAddress(e.target.value)} required placeholder="Connaught Place, New Delhi" />
                  </div>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label>Latitude (GPS)</label>
                      <input type="number" step="any" className="form-control" value={newShopLat} onChange={e => setNewShopLat(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label>Longitude (GPS)</label>
                      <input type="number" step="any" className="form-control" value={newShopLng} onChange={e => setNewShopLng(e.target.value)} required />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Description</label>
                    <textarea className="form-control" rows="2" value={newShopDesc} onChange={e => setNewShopDesc(e.target.value)} required placeholder="Organic daily needs store." />
                  </div>
                  <div className="form-group">
                    <label>Banner Image URL</label>
                    <input type="url" className="form-control" value={newShopBanner} onChange={e => setNewShopBanner(e.target.value)} placeholder="https://..." />
                  </div>
                  
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                    <button type="submit" className="btn btn-primary btn-full btn-sm">
                      {editingShop ? 'Save Details' : 'Register Store'}
                    </button>
                    {editingShop && (
                      <button type="button" className="btn btn-secondary btn-full btn-sm" onClick={() => { setEditingShop(null); setNewShopName(''); setNewShopDesc(''); setNewShopBanner(''); setNewShopAddress(''); }}>
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Shops Table */}
              <div className="glass-panel">
                <h3 className="mb-4" style={{ fontSize: '1.25rem', fontWeight: 700 }}>Merchant Shops Directory</h3>
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Store Info</th>
                        <th>Category</th>
                        <th>Address & GPS</th>
                        <th>Rating</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shops.map(shop => {
                        const lng = shop.location?.coordinates?.[0] || 77.2090;
                        const lat = shop.location?.coordinates?.[1] || 28.6139;
                        return (
                          <tr key={shop._id}>
                            <td>
                              <strong>{shop.name}</strong>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {shop._id}</div>
                            </td>
                            <td><span className="badge badge-ready" style={{ textTransform: 'uppercase' }}>{shop.category}</span></td>
                            <td style={{ fontSize: '0.8rem', maxWidth: '200px', wordBreak: 'break-word' }}>
                              {shop.address || 'No address'}<br/>
                              <code style={{ fontSize: '0.75rem', color: 'var(--primary)' }}>({lat.toFixed(4)}, {lng.toFixed(4)})</code>
                            </td>
                            <td>⭐ {Number(shop.rating || 5.0).toFixed(1)}</td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="table-actions">
                                <button className="btn btn-outline btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }} onClick={() => handleInspectCatalog(shop)}>
                                  Manage Items
                                </button>
                                <button className="btn btn-secondary btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }} onClick={() => handleStartEditShop(shop)}>
                                  Edit
                                </button>
                                <button className="btn btn-danger btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem', background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)' }} onClick={() => handleDeleteShop(shop._id)}>
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* Selected Merchant Catalog manager */
            <div className="glass-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--bg-card-border)', paddingBottom: '0.5rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Catalog Directory: {selectedShopCatalog.name}</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Add, delete, or update product entries and stock levels.</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => setSelectedShopCatalog(null)}>Back to Shops</button>
              </div>

              <div className="shopkeeper-panel-split">
                {/* Catalog Item form */}
                <form onSubmit={handleCreateOrUpdateItem} style={{ background: 'rgba(255,255,255,0.02)', padding: '1.25rem', borderRadius: '8px', border: '1px solid var(--bg-card-border)', height: 'fit-content' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--primary)', marginBottom: '1rem' }}>
                    {editingItem ? 'Edit Product Item' : 'Add Product Item'}
                  </h4>
                  <div className="form-group">
                    <label>Product Name</label>
                    <input type="text" className="form-control" value={newItemName} onChange={e => setNewItemName(e.target.value)} required placeholder="e.g. Organic Milk 1L" />
                  </div>
                  <div className="form-group">
                    <label>Price (₹)</label>
                    <input type="number" min="0" step="any" className="form-control" value={newItemPrice} onChange={e => setNewItemPrice(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label>Stock Quantity (Units)</label>
                    <input type="number" min="0" className="form-control" value={newItemQty} onChange={e => setNewItemQty(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label>Description</label>
                    <textarea className="form-control" rows="2" value={newItemDesc} onChange={e => setNewItemDesc(e.target.value)} required placeholder="Creamy pasteurized whole milk..." />
                  </div>
                  <div className="form-group">
                    <label>Photo Image URL</label>
                    <input type="url" className="form-control" value={newItemImage} onChange={e => setNewItemImage(e.target.value)} placeholder="https://..." />
                  </div>
                  
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                    <button type="submit" className="btn btn-primary btn-full btn-sm">
                      {editingItem ? 'Save Changes' : 'Add Product'}
                    </button>
                    {editingItem && (
                      <button type="button" className="btn btn-secondary btn-full btn-sm" onClick={() => { setEditingItem(null); setNewItemName(''); setNewItemDesc(''); setNewItemPrice(''); setNewItemQty(''); setNewItemImage(''); }}>
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                {/* Catalog Items list */}
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Image</th>
                        <th>Product Details</th>
                        <th>Pricing</th>
                        <th>Stock Level</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {catalogItems.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="text-center" style={{ color: 'var(--text-muted)', padding: '2rem' }}>No products registered in this shop catalog.</td>
                        </tr>
                      ) : (
                        catalogItems.map(item => (
                          <tr key={item._id || item.id}>
                            <td>
                              <div style={{ width: '40px', height: '40px', borderRadius: '6px', backgroundSize: 'cover', backgroundPosition: 'center', backgroundImage: `url('${item.image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=300'}')` }}></div>
                            </td>
                            <td>
                              <strong>{item.name}</strong>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.description}</div>
                            </td>
                            <td style={{ fontWeight: 700, color: 'var(--secondary)' }}>₹{Number(item.price).toFixed(2)}</td>
                            <td>
                              <span className={`badge ${item.quantity > 5 ? 'badge-delivered' : 'badge-pending'}`} style={{ fontSize: '0.75rem' }}>
                                {item.quantity} units
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="table-actions">
                                <button className="btn btn-outline btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }} onClick={() => {
                                  setEditingItem(item);
                                  setNewItemName(item.name);
                                  setNewItemDesc(item.description || '');
                                  setNewItemPrice(item.price.toString());
                                  setNewItemQty(item.quantity.toString());
                                  setNewItemImage(item.image || '');
                                }}>
                                  Edit/Stock
                                </button>
                                <button className="btn btn-danger btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem', background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)' }} onClick={() => handleDeleteCatalogItem(item._id || item.id)}>
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: CATEGORIES ==================== */}
      {activeTab === 'categories' && (
        <div className="shopkeeper-panel-split">
          {/* Add Category Form */}
          <div className="glass-panel" style={{ height: 'fit-content', padding: '1.5rem' }}>
            <h3 className="mb-4" style={{ fontSize: '1.15rem', fontWeight: 700 }}>Add Shop Category</h3>
            <form onSubmit={handleAddCategory}>
              <div className="form-group">
                <label>Category ID (Unique Slug)</label>
                <input type="text" className="form-control" value={newCatId} onChange={e => setNewCatId(e.target.value)} required placeholder="e.g. electronics" />
              </div>
              <div className="form-group">
                <label>Display Name</label>
                <input type="text" className="form-control" value={newCatName} onChange={e => setNewCatName(e.target.value)} required placeholder="e.g. Electronics & Gadgets" />
              </div>
              <button type="submit" className="btn btn-primary btn-full mt-4 btn-sm">Create Category</button>
            </form>
          </div>

          {/* Categories directory */}
          <div className="glass-panel">
            <h3 className="mb-4" style={{ fontSize: '1.25rem', fontWeight: 700 }}>Active Shop Categories</h3>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Category ID</th>
                    <th>Display Name</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map(cat => (
                    <tr key={cat._id}>
                      <td><code style={{ color: 'var(--primary)', fontWeight: 'bold' }}>{cat._id}</code></td>
                      <td><strong>{cat.name}</strong></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn btn-danger btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem', background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)' }} onClick={() => handleDeleteCategory(cat._id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 5: DISPATCH DISPATCHER ==================== */}
      {activeTab === 'dispatch' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Dispatch Manual assignment form */}
          {assigningOrder && (
            <div className="glass-panel" style={{ padding: '1.5rem', background: 'rgba(99,102,241,0.05)', border: '1px solid var(--primary)' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem' }}>Manually Dispatch Order: #{(assigningOrder._id).toUpperCase()}</h3>
              <form onSubmit={handleAssignDispatchRider} className="dispatch-form-flex">
                <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                  <label>Select Available Delivery Partner (Rider)</label>
                  <select className="form-control" value={selectedRiderId} onChange={e => setSelectedRiderId(e.target.value)} required style={{ background: '#1e293b', border: '1px solid var(--bg-card-border)', color: 'var(--text-primary)', width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
                    <option value="">-- Choose Rider --</option>
                    {registeredRiders.map(rider => (
                      <option key={rider._id || rider.id} value={rider._id || rider.id}>
                        {rider.name} ({rider.phone || 'No phone'}) - {rider.vehicleType} [{rider.vehicleNumber || 'No plate'}]
                      </option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn btn-primary btn-sm" style={{ height: '42px' }}>Confirm Dispatch</button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setAssigningOrder(null); setSelectedRiderId(''); }} style={{ height: '42px' }}>Cancel</button>
              </form>
            </div>
          )}

          {/* Unassigned orders list */}
          <div className="glass-panel">
            <h3 className="mb-4" style={{ fontSize: '1.25rem', fontWeight: 700 }}>Orders Ready For Dispatch</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
              The following orders have been prepared by the merchants and are ready for pickup. Assign a delivery partner to dispatch them.
            </p>
            
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Merchant Shop</th>
                    <th>Delivery Address</th>
                    <th>Items ordered</th>
                    <th>Pricing</th>
                    <th style={{ textAlign: 'right' }}>Courier Control</th>
                  </tr>
                </thead>
                <tbody>
                  {unassignedOrders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center" style={{ color: 'var(--text-muted)', padding: '2rem' }}>No orders currently waiting for dispatch.</td>
                    </tr>
                  ) : (
                    unassignedOrders.map(order => {
                      const itemsStr = order.items.map(i => `${i.name} (x${i.quantity})`).join(', ');
                      return (
                        <tr key={order._id || order.id}>
                          <td className="order-id" style={{ fontSize: '0.85rem' }}>{(order._id || order.id).toUpperCase()}</td>
                          <td><strong>{order.shop_name}</strong></td>
                          <td style={{ fontSize: '0.85rem' }}>{order.address}</td>
                          <td style={{ fontSize: '0.85rem' }}>{itemsStr}</td>
                          <td style={{ fontWeight: 700 }}>₹{Number(order.total).toFixed(2)}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="btn btn-secondary btn-xs" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }} onClick={() => { setAssigningOrder(order); setSelectedRiderId(''); }}>
                              Assign Rider
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
