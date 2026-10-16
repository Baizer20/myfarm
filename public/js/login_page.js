// ดึงฟังก์ชันที่จำเป็นจาก React object
const { useState, useEffect } = React;

const LoginPage = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // เรียกใช้งานไอคอนหลังจาก Component แสดงผลเสร็จแล้ว
    useEffect(() => {
        if (window.lucide) {
            window.lucide.createIcons();
        }
    }, []);

    const handleLogin = (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        if (!window.auth) {
            setLoading(false);
            setError('ระบบเชื่อมต่อ Firebase ขัดข้อง');
            console.error("Auth object not found!");
            return;
        }

        // เรียกใช้ auth จาก config.js
        window.auth.signInWithEmailAndPassword(email, password)
            .then(() => {
                window.location.href = 'dashboard.html';
            })
            .catch((err) => {
                setLoading(false);
                setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
                console.error(err);
            });
    };

    return (
        <div className="bg-white/80 backdrop-blur-2xl p-10 rounded-[3rem] shadow-2xl border border-white">
            <div className="text-center mb-10">
                <div className="w-20 h-20 bg-[#5D4037] rounded-[2rem] flex items-center justify-center mx-auto mb-4 shadow-xl text-white">
                    <i data-lucide="sprout" className="w-10 h-10"></i>
                </div>
                <h1 className="text-2xl font-bold text-gray-800">Smart Farm</h1>
                <p className="text-gray-400 text-xs mt-2 uppercase tracking-widest">Management System</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-4">Account Email</label>
                    <input 
                        type="email" 
                        className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-[#5D4037]/20 outline-none text-sm transition-all"
                        placeholder="admin@farm.com"
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase ml-4">Security Password</label>
                    <input 
                        type="password" 
                        className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-[#5D4037]/20 outline-none text-sm transition-all"
                        placeholder="••••••••"
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </div>

                {error && <div className="text-red-500 text-[10px] text-center font-bold bg-red-50 py-2 rounded-lg">{error}</div>}

                <button 
                    type="submit" 
                    disabled={loading}
                    className={`w-full py-5 rounded-2xl font-bold text-white shadow-lg transition-all active:scale-95
                        ${loading ? 'bg-gray-300' : 'bg-[#5D4037] hover:shadow-[#5D4037]/30'}`}
                >
                    {loading ? 'AUTHENTICATING...' : 'SIGN IN'}
                </button>
            </form>
        </div>
    );
};

// เช็กความพร้อมของโครงสร้าง HTML (DOM) ก่อนทำการรันระบบ ป้องกันปัญหาหน้าขาว
const mountLogin = () => {
    const rootElement = document.getElementById('login-root');
    if (rootElement) {
        const root = ReactDOM.createRoot(rootElement);
        root.render(<LoginPage />);
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountLogin);
} else {
    mountLogin();
}