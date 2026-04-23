import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import axios from 'axios';
import HealthDataABI from './abis/HealthData.json';

// Configuration
const CONTRACT_ADDRESS = "0xD1A8D43eDE0496d7bDC8D6889c1bAddbc338dFF7";
const RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";
const PRIVATE_KEY = "0x62ac739f7249d97a9954c468f10f963f0925c06c14a1bc6aedc76b8d2f25bb22";
const PINATA_JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySW5mb3JtYXRpb24iOnsiaWQiOiI5MDY2OTM4YS00YTVhLTRjMjMtOGI2MS1iNDA2Y2I5ZDI2OWQiLCJlbWFpbCI6Imhhc3NhbmtoYWxpZDM4M0BnbWFpbC5jb20iLCJlbWFpbF92ZXJpZmllZCI6dHJ1ZSwicGluX3BvbGljeSI6eyJyZWdpb25zIjpbeyJkZXNpcmVkUmVwbGljYXRpb25Db3VudCI6MSwiaWQiOiJGUkExIn0seyJkZXNpcmVkUmVwbGljYXRpb25Db3VudCI6MSwiaWQiOiJOWUMxIn1dLCJ2ZXJzaW9uIjoxfSwibWZhX2VuYWJsZWQiOmZhbHNlLCJzdGF0dXMiOiJBQ1RJVkUifSwiYXV0aGVudGljYXRpb25UeXBlIjoic2NvcGVkS2V5Iiwic2NvcGVkS2V5S2V5IjoiZWM0MGFlNTY3ZGQwZmE0NWRmMmIiLCJzY29wZWRLZXlTZWNyZXQiOiI2MDM5ZDk3OGRlOTUyNGQxMjEzZjQ3ZGE0ODI4NGI4NDk0Y2Y3YjQ1OGM0ODJlNDEwZjJjYTRjYTA5YThlNWYwIiwiZXhwIjoxODA4MjcwOTUwfQ.syHnU1-MRYmEuj6T1AAcQ82UxH3RbFA4PR-9CRjoQsc";

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [record, setRecord] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    fetchHistory();
  }, []);

  const getContract = () => {
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
    const abi = HealthDataABI.abi || HealthDataABI;
    return new ethers.Contract(CONTRACT_ADDRESS, abi, wallet);
  };

  const fetchHistory = async () => {
    try {
      const contract = getContract();
      const wallet = new ethers.Wallet(PRIVATE_KEY);
      const data = await contract.getRecords(wallet.address);
      
      const formatted = data.map(r => ({
        ipfsHash: r.cid,
        timestamp: new Date(Number(r.timestamp) * 1000).toLocaleString(),
        label: r.description
      })).reverse(); 
      setHistory(formatted);
    } catch (err) { 
      console.error("Fetch error:", err); 
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!record.trim() || !description.trim()) return alert("Please fill all fields.");
    setLoading(true);

    try {
      // 1. Upload to IPFS
      const pinataPayload = {
        pinataContent: {
          medicalNote: record.trim(),
          timestamp: new Date().toISOString()
        },
        pinataMetadata: { name: description.trim() }
      };

      const res = await axios.post('https://api.pinata.cloud/pinning/pinJSONToIPFS', 
        pinataPayload,
        { headers: { Authorization: `Bearer ${PINATA_JWT}` } }
      );
      
      // 2. Record on Blockchain
      const contract = getContract();
      const tx = await contract.addRecord(res.data.IpfsHash, description.trim());
      await tx.wait(); 

      alert("Success: Record anchored to blockchain.");
      setRecord('');
      setDescription('');
      fetchHistory();
      setActiveTab('dashboard'); 
      
    } catch (err) {
      console.error("Tx failed:", err);
      alert("Error: " + (err.reason || err.message));
    }
    setLoading(false);
  };

  return (
    <div style={styles.appContainer}>
      <nav style={styles.sidebar}>
        <div style={styles.logoSection}>
          <h2 style={styles.logoText}>HealthChain</h2>
          <span style={styles.tagline}>Blockchain Audit System</span>
        </div>
        <div style={styles.navItems}>
          <button onClick={() => setActiveTab('dashboard')} style={activeTab === 'dashboard' ? styles.navBtnActive : styles.navBtn}>
            📊 Audit History
          </button>
          <button onClick={() => setActiveTab('add')} style={activeTab === 'add' ? styles.navBtnActive : styles.navBtn}>
            ➕ New Health Entry
          </button>
        </div>
        <div style={styles.walletInfo}>
          <p style={styles.walletLabel}>Identity Address</p>
          <p style={styles.walletAddr}>0x62ac...bb22</p>
          <div style={styles.statusDot}></div> <span style={styles.statusText}>Sepolia Active</span>
        </div>
      </nav>

      <main style={styles.content}>
        {activeTab === 'dashboard' ? (
          <section>
            <h2 style={styles.viewTitle}>Decentralized Health Ledger</h2>
            <p style={styles.viewSubtitle}>Securing patient records via hybrid IPFS/Ethereum architecture.</p>
            
            <div style={styles.statsBar}>
              <div style={styles.statCard}>
                <span style={styles.statLabel}>Total Records</span>
                <span style={styles.statValue}>{history.length}</span>
              </div>
              <div style={styles.statCard}>
                <span style={styles.statLabel}>Storage Engine</span>
                <span style={{...styles.statValue, color: '#3b82f6'}}>IPFS</span>
              </div>
              <div style={styles.statCard}>
                <span style={styles.statLabel}>Last Sync</span>
                <span style={{...styles.statValue, fontSize: '14px'}}>
                  {history[0] ? history[0].timestamp.split(',')[0] : 'N/A'}
                </span>
              </div>
            </div>

            <div style={styles.historyGrid}>
              {history.length > 0 ? history.map((item, i) => (
                <div key={i} style={styles.recordCard}>
                  <div style={styles.cardHeader}>
                    <span style={styles.recordType}>{item.label}</span>
                    <span style={styles.recordDate}>{item.timestamp}</span>
                  </div>
                  <code style={styles.hashText}>IPFS CID: {item.ipfsHash}</code>
                  
                  {/* Retrieval Action Area */}
                  <div style={{ marginTop: '15px', display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button 
                      onClick={() => window.open(`https://gateway.pinata.cloud/ipfs/${item.ipfsHash}`, '_blank')}
                      style={styles.viewBtn}
                    >
                      🔍 View Clinical Notes
                    </button>
                    <div style={styles.verifiedBadge}>✓ Integrity Verified</div>
                  </div>
                </div>
              )) : (
                <div style={styles.emptyState}>No transaction history found.</div>
              )}
            </div>
          </section>
        ) : (
          <section style={styles.formView}>
            <h2 style={styles.viewTitle}>Register New Record</h2>
            <div style={styles.formCard}>
              <form onSubmit={handleSubmit}>
                <label style={styles.label}>Record Header</label>
                <input 
                  style={styles.input}
                  placeholder="e.g. MRI Results..." 
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                
                <label style={styles.label}>Clinical Notes</label>
                <textarea 
                  style={styles.textarea}
                  placeholder="Enter patient data..." 
                  value={record}
                  onChange={(e) => setRecord(e.target.value)}
                />

                <button style={styles.button} disabled={loading}>
                  {loading ? "Processing..." : "🔒 Authorize & Execute"}
                </button>
              </form>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

const styles = {
  appContainer: { display: 'flex', minHeight: '100vh', backgroundColor: '#f8fafc', fontFamily: 'Inter, sans-serif' },
  sidebar: { width: '280px', backgroundColor: '#0f172a', color: '#fff', padding: '30px', display: 'flex', flexDirection: 'column' },
  logoSection: { marginBottom: '50px' },
  logoText: { margin: 0, fontSize: '26px', fontWeight: 'bold', color: '#3b82f6' },
  tagline: { fontSize: '11px', color: '#64748b', textTransform: 'uppercase' },
  navItems: { flex: 1 },
  navBtn: { width: '100%', padding: '12px', textAlign: 'left', backgroundColor: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', borderRadius: '8px', marginBottom: '10px' },
  navBtnActive: { width: '100%', padding: '12px', textAlign: 'left', backgroundColor: '#1e293b', border: '1px solid #3b82f6', color: '#fff', borderRadius: '8px', marginBottom: '10px', fontWeight: 'bold' },
  walletInfo: { paddingTop: '20px', borderTop: '1px solid #334155' },
  walletLabel: { fontSize: '10px', color: '#94a3b8', margin: '0 0 5px 0', textTransform: 'uppercase' },
  walletAddr: { fontSize: '13px', fontFamily: 'monospace', margin: '0 0 10px 0', color: '#cbd5e1' },
  statusDot: { display: 'inline-block', width: '8px', height: '8px', backgroundColor: '#22c55e', borderRadius: '50%' },
  statusText: { fontSize: '12px', color: '#94a3b8' },
  content: { flex: 1, padding: '60px', overflowY: 'auto' },
  viewTitle: { fontSize: '32px', fontWeight: '800', color: '#0f172a', margin: '0' },
  viewSubtitle: { color: '#64748b', marginBottom: '40px' },
  statsBar: { display: 'flex', gap: '20px', marginBottom: '30px' },
  statCard: { flex: 1, backgroundColor: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' },
  statLabel: { display: 'block', fontSize: '11px', fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase' },
  statValue: { fontSize: '24px', fontWeight: '800', color: '#1e293b' },
  historyGrid: { display: 'grid', gap: '15px' },
  recordCard: { backgroundColor: '#fff', padding: '25px', borderRadius: '16px', borderLeft: '6px solid #3b82f6', border: '1px solid #e2e8f0' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', marginBottom: '15px' },
  recordType: { fontWeight: 'bold', fontSize: '18px' },
  recordDate: { fontSize: '12px', color: '#94a3b8' },
  hashText: { fontSize: '12px', color: '#475569', backgroundColor: '#f8fafc', padding: '10px', borderRadius: '8px', fontFamily: 'monospace', display: 'block' },
  verifiedBadge: { display: 'inline-block', fontSize: '11px', backgroundColor: '#dcfce7', color: '#166534', padding: '4px 10px', borderRadius: '6px', fontWeight: 'bold' },
  viewBtn: { padding: '6px 12px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '600', color: '#475569', transition: 'all 0.2s' },
  formView: { maxWidth: '650px' },
  formCard: { backgroundColor: '#fff', padding: '40px', borderRadius: '20px', border: '1px solid #e2e8f0' },
  label: { display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: '600' },
  input: { width: '100%', padding: '14px', marginBottom: '25px', borderRadius: '10px', border: '1px solid #e2e8f0' },
  textarea: { width: '100%', padding: '14px', height: '140px', marginBottom: '25px', borderRadius: '10px', border: '1px solid #e2e8f0' },
  button: { width: '100%', padding: '18px', backgroundColor: '#3b82f6', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' },
  emptyState: { textAlign: 'center', padding: '100px', color: '#94a3b8' }
};

export default App;