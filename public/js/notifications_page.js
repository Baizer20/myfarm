const { useState, useEffect } = React;

// --- 1. CONFIG (Firebase) ---
const firebaseConfig = {
    apiKey: "AIzaSyDdDVSt5XQ1wJWWlgzSGX1P0cxMYuxw33M",
    authDomain: "mushroom-smart-farm.firebaseapp.com",
    databaseURL: "https://mushroom-smart-farm-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "mushroom-smart-farm",
    storageBucket: "mushroom-smart-farm.firebasestorage.app",
    messagingSenderId: "943871833138",
    appId: "1:943871833138:web:c141dce2bad21cb194782b"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const db = firebase.database();

const Icon = ({ name, size = 20, className = "" }) => {
    useEffect(() => { if (window.lucide) window.lucide.createIcons(); }, []);
    return <i data-lucide={name} style={{ width: size, height: size }} className={className}></i>;
};

const SharedNavbar = ({ activePage }) => (
    <div className="fixed bottom-6 left-6 right-6 bg-white/70 backdrop-blur-2xl border border-white/20 rounded-[2.5rem] px-10 py-5 z-[200] flex justify-between items-center shadow-2xl">
        <button onClick={() => window.location.href = 'dashboard.html'} className={`flex flex-col items-center gap-1 transition-all ${activePage === 'home' ? 'text-[#5D4037] scale-110' : 'text-gray-300'}`}>
            <Icon name="layout-grid" size={24} />
            <span className="text-[10px] font-bold uppercase tracking-widest">หน้าหลัก</span>
        </button>
        <button onClick={() => window.location.href = 'analytics.html'} className={`flex flex-col items-center gap-1 transition-all ${activePage === 'analytics' ? 'text-[#5D4037] scale-110' : 'text-gray-300'}`}>
            <Icon name="bar-chart-3" size={24} />
            <span className="text-[10px] font-bold uppercase tracking-widest">วิเคราะห์</span>
        </button>
        <button onClick={() => window.location.href = 'notifications.html'} className={`flex flex-col items-center gap-1 transition-all ${activePage === 'alert' ? 'text-[#5D4037] scale-110' : 'text-gray-300'}`}>
            <Icon name="bell" size={24} />
            <span className="text-[10px] font-bold uppercase tracking-widest">แจ้งเตือน</span>
        </button>
    </div>
);

const NotificationPage = () => {
    const [config, setConfig] = useState({
        line_token: '',
        email_receiver: '',
        is_active: true
    });
    const [broadcastMsg, setBroadcastMsg] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isSending, setIsSending] = useState(false);
    
    const groupMembers = [
        { name: "Miku AI", role: "AI Assistant", status: "Online" },
        { name: "Farm Worker A", role: "Monitoring", status: "Active" },
        { name: "Farm Worker B", role: "Maintenance", status: "Active" }
    ];

    useEffect(() => {
        const configRef = db.ref('/settings/notifications');
        configRef.on('value', snap => {
            const data = snap.val();
            if (data) {
                setConfig({
                    line_token: data.channel_access_token || '',
                    email_receiver: data.email_receiver || '',
                    is_active: data.is_active !== undefined ? data.is_active : true
                });
            }
        });
        return () => configRef.off();
    }, []);

    const saveSettings = () => {
        setIsSaving(true);
        // ทำความสะอาดข้อมูลอีเมล (ลบช่องว่าง)
        const formattedEmails = config.email_receiver.split(',').map(email => email.trim()).filter(e => e).join(', ');
        
        db.ref('/settings/notifications').update({ 
            channel_access_token: config.line_token.trim(),
            email_receiver: formattedEmails,
            is_active: config.is_active,
            updated_at: firebase.database.ServerValue.TIMESTAMP 
        }).then(() => {
            alert("✅ บันทึกการตั้งค่าระบบเรียบร้อย!");
            setIsSaving(false);
        }).catch(err => {
            alert("❌ เกิดข้อผิดพลาด: " + err.message);
            setIsSaving(false);
        });
    };

    const sendBroadcast = () => {
        if (!broadcastMsg.trim()) return alert("กรุณาพิมพ์ข้อความก่อนส่ง!");
        if (!config.line_token) return alert("กรุณาตั้งค่า LINE Token ก่อน!");

        setIsSending(true);
        
        // ส่งไปยัง Firebase เพื่อให้ Backend (Node.js/Python) ดึงไปส่งต่อ
        db.ref('/messages/outbox').push({
            message: broadcastMsg,
            type: 'broadcast',
            timestamp: firebase.database.ServerValue.TIMESTAMP,
            status: 'pending',
            target_token: config.line_token // ส่ง token ไปด้วยเพื่อให้ backend ใช้งานได้ทันที
        }).then(() => {
            alert("🚀 ข้อความถูกส่งเข้าคิวระบบแล้ว! (รอ Bot ประมวลผล)");
            setBroadcastMsg('');
            setIsSending(false);
        }).catch(err => {
            alert("❌ ส่งไม่สำเร็จ: " + err.message);
            setIsSending(false);
        });
    };

    return (
        <div className="min-h-screen bg-[#F2F2F7] p-6 pb-48 font-['Kanit'] text-gray-800">
            <header className="max-w-xl mx-auto mb-10 mt-4">
                <p className="text-blue-500 text-[10px] font-bold uppercase tracking-[0.3em] mb-1">Command Center</p>
                <h1 className="text-4xl font-bold tracking-tight text-gray-900">Notifications</h1>
            </header>

            <div className="max-w-xl mx-auto space-y-6">
                
                {/* 1. BROADCAST PANEL */}
                <div className="bg-white/80 backdrop-blur-xl p-8 rounded-[3rem] shadow-xl shadow-gray-200/50 border border-white">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="bg-gradient-to-tr from-purple-500 to-indigo-600 text-white p-3.5 rounded-2xl shadow-lg shadow-purple-100">
                            <Icon name="send" size={22} />
                        </div>
                        <div>
                            <h3 className="font-bold text-xl">LINE Broadcast</h3>
                            <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest">ประกาศข่าวสารผ่าน LINE</p>
                        </div>
                    </div>
                    
                    <textarea 
                        className="w-full h-32 p-5 bg-gray-50 border-none rounded-[2rem] focus:ring-2 focus:ring-purple-500/20 outline-none text-sm text-gray-700 resize-none transition-all placeholder:text-gray-300 mb-4"
                        placeholder="พิมพ์สิ่งที่ต้องการแจ้งเตือนไปยังสมาชิก..."
                        value={broadcastMsg}
                        onChange={(e) => setBroadcastMsg(e.target.value)}
                    />
                    
                    <button 
                        onClick={sendBroadcast}
                        disabled={isSending}
                        className={`w-full py-5 rounded-[1.8rem] font-bold text-white shadow-lg transition-all active:scale-95 flex items-center justify-center gap-3
                            ${isSending ? 'bg-gray-300' : 'bg-gray-900 hover:bg-black shadow-gray-300'}`}
                    >
                        <Icon name="megaphone" size={18} />
                        {isSending ? 'SENDING...' : 'ANNOUNCE TO LINE'}
                    </button>
                </div>

                {/* 2. GROUP MEMBERS */}
                <div className="bg-white/80 backdrop-blur-xl p-8 rounded-[3rem] shadow-xl shadow-gray-200/50 border border-white">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-4">
                            <div className="bg-blue-500 text-white p-3.5 rounded-2xl shadow-lg shadow-blue-100">
                                <Icon name="users" size={22} />
                            </div>
                            <h3 className="font-bold text-xl">Team Members</h3>
                        </div>
                        <span className="bg-blue-50 text-blue-600 px-4 py-1.5 rounded-full text-[10px] font-bold">{groupMembers.length} Online</span>
                    </div>
                    
                    <div className="space-y-4">
                        {groupMembers.map((m, i) => (
                            <div key={i} className="flex justify-between items-center p-4 bg-gray-50/50 rounded-3xl border border-white">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center font-bold text-blue-500 border border-blue-50">
                                        {m.name.charAt(0)}
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-800 text-sm">{m.name}</p>
                                        <p className="text-[9px] text-gray-400 font-bold uppercase tracking-tight">{m.role}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                                    <span className="text-[9px] font-bold text-green-500 uppercase tracking-widest">{m.status}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* 3. SETTINGS PANEL (เพิ่มส่วน Email รับหลายคน) */}
                <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-white">
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3">
                            <div className="bg-[#5D4037] text-white p-3 rounded-2xl shadow-lg">
                                <Icon name="settings" size={20} />
                            </div>
                            <h3 className="font-bold text-lg text-gray-800">Alert Config</h3>
                        </div>
                        <button 
                            onClick={() => setConfig({...config, is_active: !config.is_active})}
                            className={`w-12 h-6 rounded-full transition-all relative ${config.is_active ? 'bg-green-500' : 'bg-gray-200'}`}
                        >
                            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${config.is_active ? 'left-7' : 'left-1'}`}></div>
                        </button>
                    </div>

                    <div className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-4 tracking-widest">LINE Channel Access Token</label>
                            <input 
                                className="w-full p-5 bg-gray-50 border-none rounded-[1.5rem] focus:ring-2 focus:ring-[#5D4037]/20 outline-none text-xs text-gray-600"
                                value={config.line_token}
                                onChange={(e) => setConfig({...config, line_token: e.target.value})}
                                type="password"
                                placeholder="ใส่ Token จาก Line Developers"
                            />
                        </div>
                        
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-4 tracking-widest">Email Recipients (ใช้เครื่องหมาย , แยก)</label>
                            <textarea 
                                className="w-full p-5 bg-gray-50 border-none rounded-[1.5rem] focus:ring-2 focus:ring-[#5D4037]/20 outline-none text-xs text-gray-600 min-h-[100px] resize-none"
                                value={config.email_receiver}
                                onChange={(e) => setConfig({...config, email_receiver: e.target.value})}
                                placeholder="เช่น user1@email.com, user2@email.com"
                            />
                            <p className="text-[9px] text-gray-400 ml-4 font-medium italic">* ระบบจะส่งการแจ้งเตือนความผิดปกติไปยังทุกอีเมลที่ระบุ</p>
                        </div>

                        <button 
                            onClick={saveSettings} 
                            disabled={isSaving}
                            className="w-full py-5 rounded-[1.5rem] font-bold text-white bg-[#5D4037] shadow-xl hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2"
                        >
                            <Icon name="save" size={18} />
                            {isSaving ? 'SAVING CONFIG...' : 'SAVE SYSTEM CONFIG'}
                        </button>
                    </div>
                </div>

                <footer className="text-center py-10">
                    <p className="text-[9px] text-gray-300 font-bold uppercase tracking-[0.5em]">Developed by Wattana Phatai</p>
                    <p className="text-[8px] text-gray-200 mt-2 italic">© 2026 Mushroom Smart Farm Project</p>
                </footer>

            </div>

            <SharedNavbar activePage="alert" />
        </div>
    );
};

const root = ReactDOM.createRoot(document.getElementById('notification-root'));
root.render(<NotificationPage />);