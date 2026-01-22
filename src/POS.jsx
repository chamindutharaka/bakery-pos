import { useState, useEffect } from "react";
import {
  addDoc,
  collection,
  updateDoc,
  deleteDoc,
  doc,
  Timestamp,
  onSnapshot
} from "firebase/firestore";
import { db } from "./firebase";
import { signOut } from "firebase/auth";
import { auth } from "./firebase";
import Receipt from "./Receipt.jsx";
import "./POS.css";

// Charts
import {
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, ResponsiveContainer
} from "recharts";

export default function POS({ user }) {

  /* ================= STATE ================= */
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [cash, setCash] = useState("");
  const [order, setOrder] = useState(null);

  const [orders, setOrders] = useState([]);
  const [pbarcode, setPbarcode] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [expenseName, setExpenseName] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");

  // Search & Filter
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState(""); // NEW: Search State

  // Product form
  const [showProductManager, setShowProductManager] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pname, setPname] = useState("");
  const [pprice, setPprice] = useState("");
  const [pprofit, setPprofit] = useState("");
  const [pcategory, setPcategory] = useState("Bakery");
  const [pstock, setPstock] = useState("");

  const today = new Date();

  /* ================= HELPERS ================= */
  const isToday = (ts) => ts.toDate().toDateString() === today.toDateString();
  const isThisMonth = (ts) => {
    const d = ts.toDate();
    return d.getMonth() === today.getMonth() &&
           d.getFullYear() === today.getFullYear();
  };

  // --- NEW: CASH DRAWER FUNCTION ---
  const triggerCashDrawer = () => {
    // This creates a hidden print job. 
    // The printer will receive this, print a tiny dot, and trigger the RJ11 pulse to open the drawer.
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    document.body.appendChild(iframe);
    iframe.contentWindow.document.write("<p>.</p>");
    iframe.contentWindow.document.close();
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1000);
  };

  const handleBarcodeScan = (code) => {
    // Find product in the real-time product list
    const product = products.find(p => p.barcode === code);
  
    if (!product) {
      alert("Product not found");
      return;
    }

    if (product.stock <= 0) {
      alert("Product is out of stock!");
      return;
    }
  
    addItem(product);
  };

  // --- FIXED REFUND LOGIC ---
  const refundOrder = async (order) => {
    if (!window.confirm("Refund this order?")) return;
  
    try {
      // Restore stock
      for (const item of order.items) {
        // Validation: Ensure the ID exists before calling doc()
        if (!item.id) {
          console.error("Item missing ID:", item);
          continue; 
        }

        // Find the current product in your local 'products' state to get latest stock
        const currentProduct = products.find(p => p.id === item.id);
        
        if (currentProduct) {
          await updateDoc(doc(db, "products", item.id), {
            stock: currentProduct.stock + item.qty
          });
        }
      }
  
      // Mark order refunded (Ensure order.id exists)
      if (order.id) {
        await updateDoc(doc(db, "orders", order.id), {
          status: "REFUNDED"
        });
        alert("Order refunded successfully");
      } else {
        console.error("Order ID is missing. Cannot update status.");
      }
    } catch (error) {
      console.error("Refund failed:", error);
      alert("Error processing refund. Check console for details.");
    }
  };

  /* ================= REAL-TIME DATA LISTENERS ================= */
  useEffect(() => {
    const unsubProducts = onSnapshot(collection(db, "products"), (snapshot) => {
      const prods = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setProducts(prods);
    });

   // Inside your useEffect listener for Orders:
const unsubOrders = onSnapshot(collection(db, "orders"), (snapshot) => {
  // Use d.id so the order object has an ID for the refund function to use
  const ords = snapshot.docs.map(d => ({ id: d.id, ...d.data() })); 
  setOrders(ords);
});

    const unsubExpenses = onSnapshot(collection(db, "expenses"), (snapshot) => {
      const exps = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setExpenses(exps);
    });

    return () => {
      unsubProducts();
      unsubOrders();
      unsubExpenses();
    };
  }, []);

  /* ================= CART ================= */
  const addItem = (p) => {
    if (p.stock <= 0) return;
    const found = cart.find(i => i.id === p.id);
    found
      ? setCart(cart.map(i => i.id === p.id ? { ...i, qty: i.qty + 1 } : i))
      : setCart([...cart, { ...p, qty: 1 }]);
  };

  const addExpense = async () => {
    if (!expenseName || !expenseAmount) {
      alert("Enter expense details");
      return;
    }
  
    await addDoc(collection(db, "expenses"), {
      name: expenseName,
      amount: Number(expenseAmount),
      createdAt: Timestamp.now()
    });
  
    setExpenseName("");
    setExpenseAmount("");
  };
  
  const increaseQty = (id) => {
    const itemInCart = cart.find(i => i.id === id);
    const productInDb = products.find(p => p.id === id);
    
    if(itemInCart && productInDb && itemInCart.qty >= productInDb.stock) {
        alert("Max stock reached");
        return;
    }

    setCart(cart.map(i => i.id === id ? { ...i, qty: i.qty + 1 } : i));
  };

  const decreaseQty = (id) => {
    setCart(cart.map(i => i.id === id ? { ...i, qty: i.qty - 1 } : i).filter(i => i.qty > 0));
  };

  const removeItem = (id) => {
    setCart(cart.filter(i => i.id !== id));
  };

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const totalProfit = cart.reduce((s, i) => s + (i.profit || 0) * i.qty, 0);

  /* ================= COMPLETE ORDER ================= */
  const completeOrder = async () => {

    if (cart.length === 0) return alert("Cart is empty");
    const cashAmount = Number(cash);

      if (isNaN(cashAmount)) {
        return alert("Please enter a valid cash amount");
      }

      if (cashAmount < total) {
        return alert("Insufficient cash");
      }

    const data = {
      items: cart,
      total,
      totalProfit,
      cash: cashAmount,
      balance: cashAmount - total,
      status: "COMPLETED",
      cashier: user.name,
      createdAt: Timestamp.now()
    };

    // Out of stock check
    for (const item of cart) {
      const currentProduct = products.find(p => p.id === item.id);
      if (!currentProduct || currentProduct.stock < item.qty) {
        alert(`${item.name} is out of stock or insufficient quantity.`);
        return;
      }
    }    

    await addDoc(collection(db, "orders"), data);
    
    for (const item of cart) {
      const currentProduct = products.find(p => p.id === item.id);
      await updateDoc(doc(db, "products", item.id), {
        stock: currentProduct.stock - item.qty
      });
    }

    // TRIGGER DRAWER ON SUCCESS
    triggerCashDrawer();

    setOrder(data);
    setCart([]);
    setCash("");
  };

  /* ================= PRODUCT CRUD ================= */
  const saveProduct = async () => {
    if (!pname || !pprice || !pprofit || !pstock) return alert("Fill all fields");
    const payload = {
      name: pname,
      price: Number(pprice),
      profit: Number(pprofit),
      category: pcategory,
      stock: Number(pstock),
      barcode: pbarcode,
    };
    editingId
      ? await updateDoc(doc(db, "products", editingId), payload)
      : await addDoc(collection(db, "products"), payload);
    resetProductForm();
  };

  const editProduct = (e, p) => {
    e.stopPropagation(); 
    setEditingId(p.id);
    setPname(p.name);
    setPprice(p.price);
    setPprofit(p.profit);
    setPcategory(p.category);
    setPstock(p.stock);
    setShowProductManager(true);
    setPbarcode(p.barcode || "");
  };

  const deleteProduct = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm("Delete product?")) return;
    await deleteDoc(doc(db, "products", id));
  };

  const resetProductForm = () => {
    setEditingId(null);
    setPname("");
    setPprice("");
    setPprofit("");
    setPcategory("Bakery");
    setPstock("");
    setPbarcode("");
  };

  /* ================= LOGOUT ================= */
  const logout = async () => {
    await signOut(auth);
    window.location.reload();
  };

  /* ================= UI HELPER DATA ================= */
  const dailySales = orders.filter(o => isToday(o.createdAt)).reduce((s, o) => s + o.total, 0);
  const dailyProfit = orders.filter(o => isToday(o.createdAt)).reduce((s, o) => s + (o.totalProfit || 0), 0);
  
  const monthlySales = orders.filter(o => isThisMonth(o.createdAt)).reduce((s, o) => s + o.total, 0);
  const monthlyProfit = orders.filter(o => isThisMonth(o.createdAt)).reduce((s, o) => s + (o.totalProfit || 0), 0);
  
  const chartData = orders.filter(o => isThisMonth(o.createdAt)).map(o => ({
    date: o.createdAt.toDate().toLocaleDateString(),
    sales: o.total,
    profit: o.totalProfit
  }));

  const pieData = [
    { name: "Profit", value: monthlyProfit },
    { name: "Expenses", value: expenses.filter(e => isThisMonth(e.createdAt)).reduce((s, e) => s + e.amount, 0) } 
  ];

  const sortedOrders = [...orders].sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);

  const groupOrdersByDay = (orders) => {
    return orders.reduce((groups, order) => {
      const dayKey = order.createdAt.toDate().toLocaleDateString();
      if (!groups[dayKey]) {
        groups[dayKey] = { orders: [], totalSales: 0, totalProfit: 0 };
      }
      groups[dayKey].orders.push(order);
      groups[dayKey].totalSales += order.total || 0;
      groups[dayKey].totalProfit += order.totalProfit || 0;
      return groups;
    }, {});
  };
  
  const dayGroupedOrders = groupOrdersByDay(sortedOrders);

  // --- NEW: FILTER LOGIC FOR SEARCH ---
  const filteredProducts = products.filter(p => {
    // Check Category
    const matchesCategory = selectedCategory === "All" || p.category === selectedCategory;
    
    // Check Search (Name OR Barcode)
    const query = searchQuery.toLowerCase();
    const matchesSearch = p.name.toLowerCase().includes(query) || 
                          (p.barcode && p.barcode.toLowerCase().includes(query));

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="pos-layout">
      {/* --- HEADER --- */}
      <header className="pos-header">
        <div className="logo-area">
          <h1>POS System</h1>
          <span className="user-badge">{user.name} ({user.role})</span>
        </div>
        <div style={{display:'flex', gap:'10px'}}>
            {/* MANUAL OPEN DRAWER BUTTON */}
            <button 
                className="logout-btn" 
                style={{borderColor: '#10b981', color: '#10b981'}} 
                onClick={triggerCashDrawer}>
                Open Drawer
            </button>
            <button className="logout-btn" onClick={logout}>Logout</button>
        </div>
      </header>

      {/* --- MAIN CONTENT AREA --- */}
      <main className="pos-content">
        
        {/* ADMIN DASHBOARD SECTION */}
        {user.role === "admin" && (
          <div className="admin-section">
            <div className="stats-grid">
              <StatCard title="Daily Sales" value={dailySales} color="blue" />
              <StatCard title="Monthly Sales" value={monthlySales} color="indigo" />
              <StatCard title="Net Profit" value={monthlyProfit} color="green" />
                            {/* --- EXPENSES LIST --- */}
              <div className="expense-list-card">
                <h3>Recent Expenses</h3>
                <div className="table-wrapper" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Name</th>
                        <th>Amount</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds).map((exp) => (
                        <tr key={exp.id}>
                          <td>{exp.createdAt.toDate().toLocaleDateString()}</td>
                          <td>{exp.name}</td>
                          <td className="amount-cell" style={{ color: '#dc2626' }}>- Rs {exp.amount}</td>
                          <td>
                            <button 
                              className="delete-icon" 
                              onClick={async () => {
                                if(window.confirm("Delete this expense?")) {
                                  await deleteDoc(doc(db, "expenses", exp.id));
                                }
                              }}
                              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                            >
                              🗑️
                            </button>
                          </td>
                        </tr>
                      ))}
                      {expenses.length === 0 && <tr><td colSpan="4" style={{textAlign:'center'}}>No expenses recorded.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="expense-card">
                <h3>Add Expense</h3>
                <input
                  placeholder="Expense name"
                  value={expenseName}
                  onChange={e => setExpenseName(e.target.value)}
                />
                <input
                  type="number"
                  placeholder="Amount"
                  value={expenseAmount}
                  onChange={e => setExpenseAmount(e.target.value)}
                />
                <button onClick={addExpense}>Add Expense</button>
              </div>

            </div>

            <div className="charts-container">
              <div className="chart-card">
                <h3>Sales Overview</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData}>
                    <XAxis dataKey="date" hide />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={2} />
                    <Line type="monotone" dataKey="profit" stroke="#16a34a" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-card">
                <h3>Profit Ratio</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={40} outerRadius={70}>
                      <Cell fill="#16a34a" />
                      <Cell fill="#dc2626" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>


            <button className="toggle-manager-btn" onClick={() => setShowProductManager(!showProductManager)}>
              {showProductManager ? "Hide Manager" : "Manage Products"}
            </button>

            {showProductManager && (
              <div className="product-manager-card">
                <h3>{editingId ? "Edit Product" : "Add New Product"}</h3>
                <div className="form-grid">
                  <input placeholder="Product Name" value={pname} onChange={e => setPname(e.target.value)} />
                  {/* BARCODE INPUT FOR NEW ITEMS */}
                  <input
                    placeholder="Scan Barcode"
                    value={pbarcode}
                    onChange={e => setPbarcode(e.target.value)}
                    style={{border: '2px solid #e5e7eb'}}
                  />
                  <input type="number" placeholder="Price" value={pprice} onChange={e => setPprice(e.target.value)} />
                  <input type="number" placeholder="Profit" value={pprofit} onChange={e => setPprofit(e.target.value)} />
                  <select value={pcategory} onChange={e => setPcategory(e.target.value)}>
                    <option value="Bakery">Bakery</option>
                    <option value="Meals">Meals</option>
                    <option value="Essentials">Essentials</option>
                  </select>
                  <input type="number" placeholder="Stock" value={pstock} onChange={e => setPstock(e.target.value)} />
                  <button className="save-btn" onClick={saveProduct}>{editingId ? "Update" : "Add Product"}</button>
                  {editingId && <button className="cancel-btn" onClick={resetProductForm}>Cancel</button>}
                </div>
              </div>
            )}
            
          </div>
        )}

        {/* SEARCH AND TABS */}
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px'}}>
            <div className="category-tabs" style={{margin: 0}}>
            {["All", "Bakery", "Meals", "Essentials"].map(c => (
                <button
                key={c}
                className={`tab-btn ${selectedCategory === c ? "active" : ""}`}
                onClick={() => setSelectedCategory(c)}
                >
                {c}
                </button>
            ))}
            </div>
            {/* NEW SEARCH BAR */}
            <input 
                type="text" 
                placeholder="🔍 Search item or scan..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                    padding: '8px 12px',
                    borderRadius: '20px',
                    border: '1px solid #ccc',
                    width: '250px'
                }}
            />
        </div>
        
        {/* BARCODE INPUT (For quick scanning to cart)
        <input
          type="text"
          placeholder="Scan barcode to add to cart..."
          className="barcode-input"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleBarcodeScan(e.target.value);
              e.target.value = "";
            }
          }}
        /> */}

        {/* PRODUCT GRID (USES FILTERED PRODUCTS) */}
        <div className="product-grid">
          {filteredProducts.map(p => (
              <div key={p.id} className={`product-card ${p.stock <= 0 ? "out-of-stock" : ""}`} onClick={() => addItem(p)}>
                <div className="product-info">
                  <h4>{p.name}</h4>
                  <p className="price">Rs {p.price}</p>
                </div>
                <div className="product-stock">Stock: {p.stock}</div>
                
                {user.role === "admin" && (
                  <div className="admin-controls" style={{ pointerEvents: 'auto' }}>
                    <span onClick={(e) => editProduct(e, p)}>✏️</span>
                    <span onClick={(e) => deleteProduct(e, p.id)} className="delete-icon">🗑️</span>
                  </div>
                )}
              </div>
            ))}
            {filteredProducts.length === 0 && <p style={{gridColumn: '1/-1', textAlign:'center', color:'#888'}}>No products found.</p>}
        </div>
        <br/>

            {/* TRANSACTION LIST */}
            <div className="transactions-panel">
              <h3>Recent Transactions</h3>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Date & Time</th>
                      <th>Cashier</th>
                      <th>Items Qty</th>
                      <th>Total Amount</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedOrders.map((o, index) => (
                      <tr key={index}>
                        <td>{o.createdAt.toDate().toLocaleString()}</td>
                        <td>{o.cashier}</td>
                        <td>{o.items.reduce((sum, i) => sum + i.qty, 0)}</td>
                        <td className="amount-cell">Rs {o.total}</td>
                        <td>{user.role === "admin" && o.status !== "REFUNDED" && (
                            <button onClick={() => refundOrder(o)}>Refund</button>
                          )}
                          </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            

        {/* ===== DAY BY DAY TRANSACTIONS ===== */}
        <br/>
<div className="transactions-panel">
  <h3>Day by Day Transactions</h3>

  {Object.keys(dayGroupedOrders).map((day) => {
    const dayData = dayGroupedOrders[day];

    return (
      <div key={day} className="day-block">
        <h4 className="day-title">📅 {day}</h4>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Cashier</th>
                <th>Items Qty</th>
                <th>Total Amount</th>
                <th>Profit</th>
              </tr>
            </thead>
            <tbody>
              {dayData.orders.map((o, index) => (
                <tr key={index}>
                  <td>{o.createdAt.toDate().toLocaleTimeString()}</td>
                  <td>{o.cashier}</td>
                  <td>{o.items.reduce((sum, i) => sum + i.qty, 0)}</td>
                  <td>Rs {o.total}</td>
                  <td className="profit-cell">Rs {o.totalProfit}</td>
                </tr>
              ))}

              {/* END OF DAY SUMMARY */}
              <tr className="day-summary-row">
                <td colSpan="3"><strong>End of Day Total</strong></td>
                <td><strong>Rs {dayData.totalSales}</strong></td>
                <td><strong>Rs {dayData.totalProfit}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  })}
</div>

      </main>

      {/* --- RIGHT SIDEBAR (CART) --- */}
      <aside className="pos-sidebar">
        <div className="cart-header">
          <h2>Current Order</h2>
          <span className="item-count">
            {cart.reduce((s, i) => s + i.qty, 0)} items
          </span>
        </div>

        <div className="cart-items-container">
          {cart.length === 0 ? (
            <div className="empty-cart">
              <p>No items added</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="cart-item">
                <div className="item-details">
                  <span className="item-name">{item.name}</span>
                  <span className="item-price">Rs {item.price * item.qty}</span>
                </div>
                <div className="item-actions">
                  <div className="qty-selector">
                    <button onClick={() => decreaseQty(item.id)}>-</button>
                    <span>{item.qty}</span>
                    <button onClick={() => increaseQty(item.id)}>+</button>
                  </div>
                  <button className="remove-btn" onClick={() => removeItem(item.id)}>×</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cart-footer">
          <div className="totals">
            <div className="row">
              <span>Subtotal</span>
              <span>Rs {total}</span>
            </div>
            <div className="row total-row">
              <span>Total</span>
              <span>Rs {total}</span>
            </div>
          </div>

          <div className="checkout-area">
            <input
              type="number"
              placeholder="Enter Cash Amount"
              className="cash-input"
              value={cash}
              onChange={e => setCash(e.target.value)}
            />
            <button className="pay-btn" onClick={completeOrder}>
              Process Payment
            </button>
          </div>
        </div>
      </aside>

      {order && <Receipt order={order} onClose={() => setOrder(null)} />}
    </div>
  );
}

function StatCard({ title, value, color }) {
  return (
    <div className={`stat-card ${color}`}>
      <span className="stat-title">{title}</span>
      <h3 className="stat-value">Rs {value.toLocaleString()}</h3>
    </div>
  );
}