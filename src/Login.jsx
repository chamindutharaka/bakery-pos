import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "./firebase";
import { doc, getDoc } from "firebase/firestore";
import { useState } from "react";
import "./POS.css"; // Reuse the same CSS file for consistency


export default function Login({ setUser }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const login = async () => {
    if (!email || !password) return alert("Please enter credentials");
    setLoading(true);
    try {
      const res = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "users", res.user.uid));
      setUser({ uid: res.user.uid, ...snap.data() });
    } catch (error) {
      alert("Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-header">
          <span className="login-logo">🍞</span>
          <h2>Bakery POS</h2>
          <p>Please sign in to your account</p>
        </div>
        
        <div className="login-form">
          <div className="input-group">
            <label>Email Address</label>
            <input 
              type="email"
              placeholder="admin@bakery.com" 
              onChange={e => setEmail(e.target.value)} 
            />
          </div>

          <div className="input-group">
            <label>Password</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              onChange={e => setPassword(e.target.value)} 
            />
          </div>

          <button className="login-submit-btn" onClick={login} disabled={loading}>
            {loading ? "Authenticating..." : "Sign In"}
          </button>
        </div>
        
        <div className="login-footer">
          <p>© 2026 Bakery Management System</p>
        </div>
      </div>
    </div>
  );
}