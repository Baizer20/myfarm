// ดึงกุญแจจาก config.js
import { auth } from './config.js';

console.log("Auth System: Ready!"); // เช็กว่าไฟล์โหลดเข้าหน้าเว็บจริงไหม

document.addEventListener('DOMContentLoaded', function() {
    
    // 1. ตรวจสอบสถานะการ Login
    auth.onAuthStateChanged((user) => {
        const path = window.location.pathname;
        console.log("Current User:", user ? user.email : "No User");

        if (!user && path.includes('dashboard.html')) {
            window.location.href = 'index.html';
        }
        
        if (user && (path.includes('index.html') || path === '/')) {
            window.location.href = 'dashboard.html';
        }
    });

    // 2. ฟังก์ชัน Login
    const btnLogin = document.getElementById('btnLogin');
    if (btnLogin) {
        console.log("Login Button: Found!"); // เช็กว่าหาปุ่ม btnLogin เจอไหม
        btnLogin.addEventListener('click', () => {
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            if (!email || !password) {
                alert("กรอกอีเมลกับรหัสผ่านด้วยนะ!");
                return;
            }

            console.log("Attempting Login for:", email);

            auth.signInWithEmailAndPassword(email, password)
                .then((userCredential) => {
                    console.log("Login Success!");
                    // ไม่ต้องใส่ redirect ตรงนี้ เพราะ onAuthStateChanged จะจัดการให้เองค่ะ
                })
                .catch((error) => {
                    console.error("Login Error:", error.code, error.message);
                    alert("เข้าไม่ได้! " + error.message);
                });
        });
    } else {
        console.warn("Login Button: Not found in this page.");
    }

    // 3. ฟังก์ชัน Logout
    window.handleLogout = () => {
        auth.signOut().then(() => {
            window.location.href = 'index.html';
        });
    };
});