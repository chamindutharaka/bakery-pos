import React, { useRef } from "react";

export default function Receipt({ order, onClose }) {
  
  return (
    <div className="receipt-overlay">
      <div className="receipt-box">
        
        {/* PRINTABLE AREA */}
        <div className="receipt-content">
          <header className="receipt-header">
            <h3>Bakery Shop</h3>
            <p>123 Baker Street, Food City</p>
            <p>Tel: +94 11 234 5678</p>
          </header>

          <div className="receipt-meta">
            <p>Date: {order.createdAt.toDate().toLocaleString()}</p>
            <p>Cashier: {order.cashier}</p>
            <p>Order ID: #{order.createdAt.seconds.toString().slice(-6)}</p>
          </div>

          <hr className="dashed-line" />

          <table className="receipt-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Amt</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, index) => (
                <tr key={index}>
                  <td className="item-name">{item.name}</td>
                  <td>{item.qty}</td>
                  <td>{item.price * item.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <hr className="dashed-line" />

          <div className="receipt-totals">
            <div className="row">
              <span>Total</span>
              <span className="total-amount">Rs {order.total}</span>
            </div>
            <div className="row">
              <span>Cash</span>
              <span>Rs {order.cash}</span>
            </div>
            <div className="row">
              <span>Change</span>
              <span>Rs {order.balance}</span>
            </div>
          </div>

          <footer className="receipt-footer">
            <p>Thank you for your purchase!</p>
            <p>Please come again.</p>
          </footer>
        </div>

        {/* ACTION BUTTONS (Won't Print) */}
        <div className="receipt-actions">
          <button className="btn-print" onClick={() => window.print()}>🖨️ Print</button>
          <button className="btn-close" onClick={onClose}>Close</button>
        </div>

      </div>
    </div>
  );
}